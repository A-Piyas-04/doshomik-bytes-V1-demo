import type { PostType } from '@doshomik/shared';
import type { Account, Suggestion } from '@/api/types';
import { D, nowIso, S, uuid, type CommentRow, type PostRow } from './db';
import { badRequest, conflict, forbidden, found, notFound } from './errors';
import type { Route } from './router';
import {
  canSeeProfile,
  commentView,
  findPost,
  followOf,
  isSearchablePost,
  isVisiblePost,
  meId,
  newestFirst,
  notificationView,
  oldestFirst,
  page,
  postView,
  profileView,
  topicRef,
  userSummary,
} from './views';
import { myXpSummary } from './xp';

// People, posts, comments, notifications and reports: apps/api/src/modules/{users,posts,comments,
// notifications,reports} on the demo database.

const account = (): Account => ({ ...D.me, xp: myXpSummary() });

/** Changes another account's stored follower count, and the visitor's following count. */
function moveFollowCounts(userId: string, delta: 1 | -1) {
  const them = D.profiles[userId];
  const me = D.profiles[meId()];
  if (them) them.followers_count = Math.max(0, them.followers_count + delta);
  if (me) me.following_count = Math.max(0, me.following_count + delta);
}

/** Ends the visitor's follow (or request) of a user. */
function endFollow(userId: string) {
  const follow = followOf(userId);
  if (!follow) return;
  D.follows = D.follows.filter((f) => f !== follow);
  if (follow.status === 'accepted') moveFollowCounts(userId, -1);
}

/** Ends a user's follow of the visitor. */
function endFollower(userId: string) {
  if (!D.followers.includes(userId)) return;
  D.followers = D.followers.filter((id) => id !== userId);
  const them = D.profiles[userId];
  const me = D.profiles[meId()];
  if (them) them.following_count = Math.max(0, them.following_count - 1);
  if (me) me.followers_count = Math.max(0, me.followers_count - 1);
}

function visiblePost(id: string): PostRow {
  const post = findPost(id);
  if (!post || !isVisiblePost(post)) throw notFound('Post');
  return post;
}

function visibleUser(id: string): string {
  if (!canSeeProfile(id)) throw notFound('User');
  return id;
}

const visiblePosts = (filter: (post: PostRow) => boolean) => D.posts.filter((post) => isVisiblePost(post) && filter(post));

// ---------- Threads (a post's or a paper's discussion) ----------

type Thread = { postId: string | null; paperId: string | null };

function resolveThread(kind: string, id: string): Thread {
  if (kind === 'posts') return { postId: visiblePost(id).id, paperId: null };
  if (!S.papers[id]) throw notFound('Paper');
  return { postId: null, paperId: id };
}

/** Comments by someone the visitor blocked are left out; deleted ones stay as placeholders. */
const visibleComment = (row: CommentRow) => !row.author_id || !D.blocks.some((block) => block.user_id === row.author_id);

export const socialRoutes: Route[] = [
  // ----- The visitor's account -----
  ['GET', '/me', () => account()],
  [
    'PATCH',
    '/me',
    ({ body }) => {
      const changes = (body ?? {}) as { display_name?: string | null; bio?: string | null; is_private?: boolean };
      const me = D.profiles[meId()]!;
      for (const key of ['display_name', 'bio', 'is_private'] as const) {
        if (changes[key] === undefined) continue;
        (D.me as Record<string, unknown>)[key] = changes[key];
        (me as unknown as Record<string, unknown>)[key] = changes[key];
      }
      // Going public lets everyone in: waiting follow requests are accepted.
      if (changes.is_private === false) {
        for (const request of D.follow_requests) {
          D.followers.push(request.user_id);
          me.followers_count++;
          const them = D.profiles[request.user_id];
          if (them) them.following_count++;
        }
        D.follow_requests = [];
      }
      return account();
    },
  ],
  ['DELETE', '/me', () => forbiddenInDemo()],
  ['GET', '/me/interests', () => ({ items: interests() })],
  [
    'PUT',
    '/me/interests',
    ({ body }) => {
      const fields = ((body as { fields?: string[] })?.fields ?? []).filter((slug, i, all) => all.indexOf(slug) === i);
      const unknown = fields.filter((slug) => !S.fields.some((f) => f.slug === slug));
      if (unknown.length) throw badRequest(`Unknown fields: ${unknown.join(', ')}`, 'UNKNOWN_FIELD');
      D.interests = fields;
      return { items: interests() };
    },
  ],
  [
    'GET',
    '/me/follow-requests',
    ({ query }) =>
      page(
        newestFirst(D.follow_requests, (r) => r.requested_at).map((r) => ({ ...userSummary(r.user_id)!, requested_at: r.requested_at })),
        query,
      ),
  ],
  [
    'POST',
    '/me/follow-requests/:id/accept',
    ({ params }) => {
      if (!D.follow_requests.some((r) => r.user_id === params.id)) throw notFound('Follow request');
      D.follow_requests = D.follow_requests.filter((r) => r.user_id !== params.id);
      D.followers.push(params.id!);
      const me = D.profiles[meId()]!;
      me.followers_count++;
      const them = D.profiles[params.id!];
      if (them) them.following_count++;
    },
  ],
  [
    'DELETE',
    '/me/follow-requests/:id',
    ({ params }) => {
      if (!D.follow_requests.some((r) => r.user_id === params.id)) throw notFound('Follow request');
      D.follow_requests = D.follow_requests.filter((r) => r.user_id !== params.id);
    },
  ],
  [
    'GET',
    '/me/blocks',
    ({ query }) =>
      page(
        newestFirst(D.blocks, (b) => b.blocked_at).map((b) => ({ user: userSummary(b.user_id)!, blocked_at: b.blocked_at })),
        query,
      ),
  ],

  // ----- People -----
  [
    'GET',
    '/users/suggestions',
    ({ query }) => {
      const limit = Math.min(50, Math.max(1, Number(query.limit ?? 10)));
      const items: Suggestion[] = Object.values(D.profiles)
        .filter((p) => p.id !== meId() && canSeeProfile(p.id) && !followOf(p.id))
        .sort((a, b) => b.followers_count - a.followers_count || b.created_at.localeCompare(a.created_at))
        .slice(0, limit)
        .map((p) => ({ ...userSummary(p.id)!, is_private: p.is_private, followers_count: p.followers_count }));
      return { items };
    },
  ],
  ['GET', '/users/:id', ({ params }) => profileView(visibleUser(params.id!))],
  [
    'GET',
    '/users/:id/posts',
    ({ params, query }) => {
      const userId = visibleUser(params.id!);
      return page(newestFirst(visiblePosts((post) => post.author_id === userId), (p) => p.created_at).map(postView), query);
    },
  ],
  [
    'PUT',
    '/users/:id/follow',
    ({ params }) => {
      const userId = visibleUser(params.id!);
      if (userId === meId()) throw badRequest('You cannot follow yourself', 'SELF_FOLLOW');
      const existing = followOf(userId);
      if (existing) return { status: existing.status };
      const status = D.profiles[userId]!.is_private ? 'pending' : 'accepted';
      D.follows.push({ user_id: userId, status, updated_at: nowIso() });
      if (status === 'accepted') moveFollowCounts(userId, 1);
      return { status };
    },
  ],
  ['DELETE', '/users/:id/follow', ({ params }) => void endFollow(params.id!)],
  [
    'PUT',
    '/users/:id/block',
    ({ params }) => {
      const userId = params.id!;
      if (!D.profiles[userId]) throw notFound('User');
      if (userId === meId()) throw badRequest('You cannot block yourself', 'SELF_BLOCK');
      if (!D.blocks.some((b) => b.user_id === userId)) D.blocks.push({ user_id: userId, blocked_at: nowIso() });
      endFollow(userId);
      endFollower(userId);
    },
  ],
  [
    'DELETE',
    '/users/:id/block',
    ({ params }) => {
      D.blocks = D.blocks.filter((b) => b.user_id !== params.id);
    },
  ],

  // ----- Posts -----
  [
    'GET',
    '/feed',
    ({ query }) =>
      page(
        newestFirst(
          visiblePosts((post) => post.status === 'published' && followOf(post.author_id)?.status === 'accepted'),
          (p) => p.created_at,
        ).map(postView),
        query,
      ),
  ],
  [
    'GET',
    '/reels',
    ({ query }) => page(newestFirst(visiblePosts((post) => post.type === 'reel' && post.status === 'published'), (p) => p.created_at).map(postView), query),
  ],
  [
    'GET',
    '/explore',
    ({ query }) =>
      page(
        newestFirst(
          D.posts.filter(
            (post) => isVisiblePost(post) && isSearchablePost(post) && post.author_id !== meId() && (!query.field || post.topic?.field === query.field),
          ),
          (p) => p.created_at,
        ).map(postView),
        query,
      ),
  ],
  [
    'GET',
    '/me/saved',
    ({ query }) => {
      const saved = newestFirst(D.saved_posts, (s) => s.created_at)
        .map((s) => findPost(s.post_id))
        .filter((post): post is PostRow => !!post && isVisiblePost(post));
      return page(saved.map(postView), query);
    },
  ],
  [
    'POST',
    '/posts',
    ({ body }) => {
      const input = body as { type: PostType; caption?: string | null; media_id?: string; topic?: string };
      const caption = input.caption?.trim() || null;
      if (input.type === 'text' && !caption) throw badRequest('Text posts need a caption');
      if (input.type === 'text' && input.media_id) throw badRequest('Text posts cannot have media');
      if (input.type !== 'text' && !input.media_id) throw badRequest(`${input.type === 'image' ? 'Image' : 'Reel'} posts need a media_id`);

      let mediaStatus: string | null = null;
      if (input.media_id) {
        const upload = found(D.uploads[input.media_id], 'Media');
        const expected = input.type === 'image' ? 'image' : 'video';
        if (upload.purpose !== 'post' || upload.kind !== expected) throw badRequest(`This post needs a ${expected} uploaded for a post`);
        if (upload.status !== 'processing' && upload.status !== 'ready') {
          throw conflict(upload.status === 'failed' ? 'This upload failed. Upload the file again.' : 'Finish the upload first', 'MEDIA_NOT_READY');
        }
        if (D.posts.some((post) => post.media_id === upload.id)) throw conflict('This upload is already used by another post', 'MEDIA_IN_USE');
        mediaStatus = upload.status;
      }
      const topic = input.topic ? topicRef(input.topic) : null;
      if (input.topic && !topic) throw badRequest(`Unknown topic: ${input.topic}`, 'UNKNOWN_REFERENCE');

      const post: PostRow = {
        id: uuid(),
        type: input.type,
        caption,
        topic,
        status: mediaStatus && mediaStatus !== 'ready' ? 'processing' : 'published',
        media: null,
        media_id: input.media_id ?? null,
        like_count: 0,
        comment_count: 0,
        liked_by_me: false,
        created_at: nowIso(),
        author_id: meId(),
        deleted: false,
      };
      D.posts.unshift(post);
      return postView(post);
    },
  ],
  ['GET', '/posts/:id', ({ params }) => postView(visiblePost(params.id!))],
  [
    'DELETE',
    '/posts/:id',
    ({ params }) => {
      const post = findPost(params.id!);
      if (!post || post.deleted) throw notFound('Post');
      if (post.author_id !== meId()) throw forbidden('You can only delete your own posts');
      post.deleted = true;
    },
  ],
  [
    'PUT',
    '/posts/:id/like',
    ({ params }) => {
      const post = visiblePost(params.id!);
      if (post.liked_by_me) return;
      post.liked_by_me = true;
      post.like_count++;
    },
  ],
  [
    'DELETE',
    '/posts/:id/like',
    ({ params }) => {
      const post = visiblePost(params.id!);
      if (!post.liked_by_me) return;
      post.liked_by_me = false;
      post.like_count = Math.max(0, post.like_count - 1);
    },
  ],
  [
    'PUT',
    '/posts/:id/save',
    ({ params }) => {
      const post = visiblePost(params.id!);
      if (!D.saved_posts.some((s) => s.post_id === post.id)) D.saved_posts.push({ post_id: post.id, created_at: nowIso() });
    },
  ],
  [
    'DELETE',
    '/posts/:id/save',
    ({ params }) => {
      D.saved_posts = D.saved_posts.filter((s) => s.post_id !== params.id);
    },
  ],

  // ----- Comments -----
  ...(['posts', 'papers'] as const).flatMap((kind): Route[] => [
    [
      'GET',
      `/${kind}/:id/comments`,
      ({ params, query }) => {
        const thread = resolveThread(kind, params.id!);
        const rows = D.comments.filter(
          (c) => !c.parent_id && visibleComment(c) && (thread.postId ? c.post_id === thread.postId : c.paper_id === thread.paperId),
        );
        return page(oldestFirst(rows, (c) => c.created_at).map(commentView), query);
      },
    ],
    [
      'POST',
      `/${kind}/:id/comments`,
      ({ params, body }) => {
        const thread = resolveThread(kind, params.id!);
        const input = body as { body: string; parent_id?: string | null };
        const text = input.body?.trim();
        if (!text) throw badRequest('body is required', 'VALIDATION_ERROR');
        if (input.parent_id) {
          const parent = D.comments.find((c) => c.id === input.parent_id);
          if (!parent || parent.post_id !== thread.postId || parent.paper_id !== thread.paperId || parent.deleted) {
            throw badRequest('You can only reply to a comment in the same thread', 'INVALID_PARENT');
          }
        }
        const row: CommentRow = {
          id: uuid(),
          post_id: thread.postId,
          paper_id: thread.paperId,
          parent_id: input.parent_id ?? null,
          body: text,
          author_id: meId(),
          deleted: false,
          created_at: nowIso(),
        };
        D.comments.push(row);
        if (thread.postId) findPost(thread.postId)!.comment_count++;
        return commentView(row);
      },
    ],
  ]),
  [
    'GET',
    '/comments/:id/replies',
    ({ params, query }) => {
      const parent = D.comments.find((c) => c.id === params.id);
      if (!parent) throw notFound('Comment');
      if (parent.post_id) visiblePost(parent.post_id);
      const rows = D.comments.filter((c) => c.parent_id === parent.id && visibleComment(c));
      return page(oldestFirst(rows, (c) => c.created_at).map(commentView), query);
    },
  ],
  [
    'DELETE',
    '/comments/:id',
    ({ params }) => {
      const comment = D.comments.find((c) => c.id === params.id && !c.deleted);
      if (!comment) throw notFound('Comment');
      if (comment.author_id !== meId()) throw forbidden('You can only delete your own comments');
      comment.deleted = true;
      const post = comment.post_id ? findPost(comment.post_id) : undefined;
      if (post) post.comment_count = Math.max(0, post.comment_count - 1);
    },
  ],

  // ----- Notifications -----
  [
    'GET',
    '/notifications',
    ({ query }) =>
      page(
        newestFirst(
          D.notifications.filter((n) => n.actor_id === meId() || canSeeProfile(n.actor_id)),
          (n) => n.created_at,
        ).map(notificationView),
        query,
      ),
  ],
  ['GET', '/notifications/unread-count', () => ({ count: D.notifications.filter((n) => !n.is_read && (n.actor_id === meId() || canSeeProfile(n.actor_id))).length })],
  [
    'POST',
    '/notifications/:id/read',
    ({ params }) => {
      const notification = D.notifications.find((n) => n.id === params.id);
      if (notification) notification.is_read = true;
    },
  ],

  // ----- Reports: accepted, and kept nowhere (there is no moderation queue in the demo) -----
  ['POST', '/reports', () => ({ status: 'open' })],
];

const interests = () =>
  S.fields
    .filter((field) => D.interests.includes(field.slug))
    .map(({ slug, name }) => ({ slug, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Deleting the account has nothing to delete in the demo. */
function forbiddenInDemo(): never {
  throw forbidden('Not available in the demo', 'DEMO');
}
