const axios = require('axios');

/**
 * XtreamService - Proxy for Xtream Codes API
 * Handles communication with Xtream servers for fetching channels and stream URLs
 */
const XtreamService = {
  /**
   * Fetch live categories (channels) from Xtream API
   * @param {string} xtreamUrl - Base URL of Xtream server (e.g., http://example.com:8000)
   * @param {string} username - Xtream API username
   * @param {string} password - Xtream API password
   * @returns {Promise<Array>} Array of channel categories
   * @throws {Error} If unable to fetch channels
   */
  async getChannels(xtreamUrl, username, password) {
    try {
      if (!xtreamUrl || !username || !password) {
        throw new Error('xtreamUrl, username, and password are required');
      }

      // Ensure URL doesn't have trailing slash for consistent formatting
      const baseUrl = xtreamUrl.replace(/\/$/, '');

      // Call Xtream API to get live categories
      const response = await axios.get(`${baseUrl}/player_api.php`, {
        params: {
          username,
          password,
          action: 'get_live_categories',
        },
        timeout: 5000, // 5 second timeout
      });

      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch channels from Xtream server: ${error.message}`);
    }
  },

  /**
   * Generate a stream URL for direct access
   * Xtream URLs are formatted directly without requiring API calls
   * @param {string} xtreamUrl - Base URL of Xtream server
   * @param {string} username - Xtream username
   * @param {string} password - Xtream password
   * @param {string|number} streamId - Stream ID
   * @returns {string} Full stream URL
   */
  getStreamUrl(xtreamUrl, username, password, streamId) {
    if (!xtreamUrl || !username || !password || !streamId) {
      throw new Error('xtreamUrl, username, password, and streamId are required');
    }

    // Ensure URL doesn't have trailing slash
    const baseUrl = xtreamUrl.replace(/\/$/, '');

    // Format: {xtreamUrl}/live/{username}/{password}/{streamId}.ts
    return `${baseUrl}/live/${username}/${password}/${streamId}.ts`;
  },

  /**
   * Validate Xtream credentials by attempting to fetch channels
   * @param {string} xtreamUrl - Base URL of Xtream server
   * @param {string} username - Xtream API username
   * @param {string} password - Xtream API password
   * @returns {Promise<boolean>} True if credentials are valid, false otherwise
   */
  async validateCredentials(xtreamUrl, username, password) {
    try {
      await this.getChannels(xtreamUrl, username, password);
      return true;
    } catch (error) {
      return false;
    }
  },
};

module.exports = XtreamService;
