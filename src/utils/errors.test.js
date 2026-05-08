const { ApiError, Errors } = require('./errors');

describe('ApiError', () => {
  test('should create an ApiError instance', () => {
    const error = new ApiError(401, 'TEST_ERROR', 'Test error message');
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe('TEST_ERROR');
    expect(error.message).toBe('Test error message');
  });

  test('should be throwable and catchable', () => {
    const error = new ApiError(401, 'TEST_ERROR', 'Test message');
    expect(() => {
      throw error;
    }).toThrow(ApiError);
  });

  test('should have proper stack trace', () => {
    const error = new ApiError(401, 'TEST_ERROR', 'Test message');
    expect(error.stack).toBeDefined();
    expect(error.stack).toContain('ApiError');
  });
});

describe('Errors', () => {
  test('should have INVALID_CREDENTIALS error', () => {
    expect(Errors.INVALID_CREDENTIALS).toBeInstanceOf(ApiError);
    expect(Errors.INVALID_CREDENTIALS.statusCode).toBe(401);
    expect(Errors.INVALID_CREDENTIALS.code).toBe('INVALID_CREDENTIALS');
    expect(Errors.INVALID_CREDENTIALS.message).toBe('Invalid username or password');
  });

  test('should have SUBSCRIPTION_EXPIRED error', () => {
    expect(Errors.SUBSCRIPTION_EXPIRED).toBeInstanceOf(ApiError);
    expect(Errors.SUBSCRIPTION_EXPIRED.statusCode).toBe(401);
    expect(Errors.SUBSCRIPTION_EXPIRED.code).toBe('SUBSCRIPTION_EXPIRED');
  });

  test('should have SUBSCRIPTION_SUSPENDED error', () => {
    expect(Errors.SUBSCRIPTION_SUSPENDED).toBeInstanceOf(ApiError);
    expect(Errors.SUBSCRIPTION_SUSPENDED.statusCode).toBe(403);
    expect(Errors.SUBSCRIPTION_SUSPENDED.code).toBe('SUBSCRIPTION_SUSPENDED');
  });

  test('should have INVALID_TOKEN error', () => {
    expect(Errors.INVALID_TOKEN).toBeInstanceOf(ApiError);
    expect(Errors.INVALID_TOKEN.statusCode).toBe(401);
    expect(Errors.INVALID_TOKEN.code).toBe('INVALID_TOKEN');
  });

  test('should have TOKEN_BLACKLISTED error', () => {
    expect(Errors.TOKEN_BLACKLISTED).toBeInstanceOf(ApiError);
    expect(Errors.TOKEN_BLACKLISTED.statusCode).toBe(401);
    expect(Errors.TOKEN_BLACKLISTED.code).toBe('TOKEN_BLACKLISTED');
  });

  test('should have MISSING_TOKEN error', () => {
    expect(Errors.MISSING_TOKEN).toBeInstanceOf(ApiError);
    expect(Errors.MISSING_TOKEN.statusCode).toBe(401);
    expect(Errors.MISSING_TOKEN.code).toBe('MISSING_TOKEN');
  });

  test('should have RATE_LIMIT_EXCEEDED error', () => {
    expect(Errors.RATE_LIMIT_EXCEEDED).toBeInstanceOf(ApiError);
    expect(Errors.RATE_LIMIT_EXCEEDED.statusCode).toBe(429);
    expect(Errors.RATE_LIMIT_EXCEEDED.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  test('should have INTERNAL_ERROR error', () => {
    expect(Errors.INTERNAL_ERROR).toBeInstanceOf(ApiError);
    expect(Errors.INTERNAL_ERROR.statusCode).toBe(500);
    expect(Errors.INTERNAL_ERROR.code).toBe('INTERNAL_ERROR');
  });
});
