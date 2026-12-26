
export const ACCESS_COOKIE = 'bl_access';
export const REFRESH_COOKIE = 'bl_refresh';

const baseOptions = (env, path) => ({
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path,
});

const accessOptions = (env) => baseOptions(env, '/api');
const refreshOptions = (env) => baseOptions(env, '/api/v1/auth');

export function setAuthCookies(res, env, { accessToken, refreshToken, expiresAt }) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...accessOptions(env),
    maxAge: env.ACCESS_TOKEN_TTL_MINUTES * 60_000,
  });

  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...refreshOptions(env),
    expires: expiresAt,
  });
}

export function clearAuthCookies(res, env) {
  res.clearCookie(ACCESS_COOKIE, accessOptions(env));
  res.clearCookie(REFRESH_COOKIE, refreshOptions(env));
}
