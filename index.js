import { AppRegistry } from 'react-native';
import { Buffer } from 'buffer';
// jpeg-js depends on a global Buffer; React Native does not ship one by default.
if (typeof global.Buffer === 'undefined') {
  global.Buffer = Buffer;
}

import 'react-native-gesture-handler';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
