// The web build of React Three Fiber (a DOM canvas). Native builds load `fiber.native.ts` instead,
// which renders through expo-gl. Import the canvas and its hooks from here, never from the package,
// so a scene and its canvas always come from the same renderer.
export { Canvas, useFrame, useThree } from '@react-three/fiber';
