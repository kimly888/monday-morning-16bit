export default {
  build: {
    // Three.js (~700 kB) is the bulk of the bundle and is needed at boot;
    // code-splitting it out adds round-trips without saving load time.
    chunkSizeWarningLimit: 1000
  }
};
