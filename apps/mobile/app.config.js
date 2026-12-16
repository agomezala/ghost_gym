module.exports = ({ config }) => {
  const baseUrl = process.env.GYM_GHOST_WEB_BASE_URL;
  return baseUrl
    ? { ...config, experiments: { ...config.experiments, baseUrl } }
    : config;
};
