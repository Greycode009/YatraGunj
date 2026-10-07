// Metro turns `import x from './file.png'` into an image source React Native can show.
declare module '*.png' {
  import type { ImageSourcePropType } from 'react-native';
  const source: ImageSourcePropType;
  export default source;
}
