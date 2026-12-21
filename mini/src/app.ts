import { config } from './config';
App({
  onLaunch() {
    if (!config.development && !config.apiBase.startsWith('https://')) {
      throw new Error('正式小程序必须通过 HTTPS 连接服务端');
    }
  },
});
