const XtreamService = require('./xtream');
const axios = require('axios');

jest.mock('axios');

describe('XtreamService', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getChannels', () => {
    it('should fetch channels from Xtream API', async () => {
      const mockChannels = [
        { category_id: '1', category_name: 'Sports' },
        { category_id: '2', category_name: 'Movies' },
      ];

      axios.get.mockResolvedValue({ data: mockChannels });

      const result = await XtreamService.getChannels(
        'http://example.com:8000',
        'testuser',
        'testpass'
      );

      expect(result).toEqual(mockChannels);
      expect(axios.get).toHaveBeenCalledWith('http://example.com:8000/player_api.php', {
        params: {
          username: 'testuser',
          password: 'testpass',
          action: 'get_live_categories',
        },
        timeout: 5000,
      });
    });

    it('should remove trailing slash from URL', async () => {
      const mockChannels = [];
      axios.get.mockResolvedValue({ data: mockChannels });

      await XtreamService.getChannels('http://example.com:8000/', 'testuser', 'testpass');

      expect(axios.get).toHaveBeenCalledWith('http://example.com:8000/player_api.php', {
        params: {
          username: 'testuser',
          password: 'testpass',
          action: 'get_live_categories',
        },
        timeout: 5000,
      });
    });

    it('should throw error when unable to fetch channels', async () => {
      axios.get.mockRejectedValue(new Error('Network timeout'));

      await expect(
        XtreamService.getChannels('http://example.com:8000', 'testuser', 'testpass')
      ).rejects.toThrow('Failed to fetch channels from Xtream server');
    });

    it('should throw error when required parameters are missing', async () => {
      await expect(XtreamService.getChannels(null, 'testuser', 'testpass')).rejects.toThrow(
        'xtreamUrl, username, and password are required'
      );

      await expect(
        XtreamService.getChannels('http://example.com', null, 'testpass')
      ).rejects.toThrow('xtreamUrl, username, and password are required');

      await expect(
        XtreamService.getChannels('http://example.com', 'testuser', null)
      ).rejects.toThrow('xtreamUrl, username, and password are required');
    });
  });

  describe('getStreamUrl', () => {
    it('should generate a stream URL', () => {
      const url = XtreamService.getStreamUrl(
        'http://example.com:8000',
        'testuser',
        'testpass',
        '12345'
      );

      expect(url).toBe('http://example.com:8000/live/testuser/testpass/12345.ts');
    });

    it('should remove trailing slash from URL', () => {
      const url = XtreamService.getStreamUrl(
        'http://example.com:8000/',
        'testuser',
        'testpass',
        '12345'
      );

      expect(url).toBe('http://example.com:8000/live/testuser/testpass/12345.ts');
    });

    it('should handle numeric streamId', () => {
      const url = XtreamService.getStreamUrl(
        'http://example.com:8000',
        'testuser',
        'testpass',
        12345
      );

      expect(url).toBe('http://example.com:8000/live/testuser/testpass/12345.ts');
    });

    it('should throw error when required parameters are missing', () => {
      expect(() => {
        XtreamService.getStreamUrl(null, 'testuser', 'testpass', '12345');
      }).toThrow('xtreamUrl, username, password, and streamId are required');

      expect(() => {
        XtreamService.getStreamUrl('http://example.com', null, 'testpass', '12345');
      }).toThrow('xtreamUrl, username, password, and streamId are required');

      expect(() => {
        XtreamService.getStreamUrl('http://example.com', 'testuser', null, '12345');
      }).toThrow('xtreamUrl, username, password, and streamId are required');

      expect(() => {
        XtreamService.getStreamUrl('http://example.com', 'testuser', 'testpass', null);
      }).toThrow('xtreamUrl, username, password, and streamId are required');
    });
  });

  describe('validateCredentials', () => {
    it('should return true for valid credentials', async () => {
      axios.get.mockResolvedValue({ data: [] });

      const result = await XtreamService.validateCredentials(
        'http://example.com:8000',
        'testuser',
        'testpass'
      );

      expect(result).toBe(true);
    });

    it('should return false for invalid credentials', async () => {
      axios.get.mockRejectedValue(new Error('Unauthorized'));

      const result = await XtreamService.validateCredentials(
        'http://example.com:8000',
        'wronguser',
        'wrongpass'
      );

      expect(result).toBe(false);
    });

    it('should return false on network error', async () => {
      axios.get.mockRejectedValue(new Error('Network timeout'));

      const result = await XtreamService.validateCredentials(
        'http://invalid.local',
        'testuser',
        'testpass'
      );

      expect(result).toBe(false);
    });
  });

  describe('integration', () => {
    it('should work together: generate URL and use credentials', async () => {
      const mockChannels = [{ category_id: '1', category_name: 'Sports' }];
      axios.get.mockResolvedValue({ data: mockChannels });

      // Validate credentials first
      const isValid = await XtreamService.validateCredentials(
        'http://example.com:8000',
        'testuser',
        'testpass'
      );
      expect(isValid).toBe(true);

      // Then generate stream URL
      const streamUrl = XtreamService.getStreamUrl(
        'http://example.com:8000',
        'testuser',
        'testpass',
        '555'
      );
      expect(streamUrl).toBe('http://example.com:8000/live/testuser/testpass/555.ts');
    });
  });
});
