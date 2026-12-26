// Copy to public/config.js. Everything in it is visible in the browser, so never put a secret or token here.
// The URL must be reachable from the TV (not localhost if the TV runs on another computer) and has no trailing slash.
export default {
  socketUrl: 'http://localhost:8200', // Socket Management
  channel: 'antrean:farmasi',
  key: '', // browser key (starts with pub_) from the Socket Management portal
};
