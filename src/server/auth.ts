import "server-only";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { getUserById } from "@/features/user/server/queries";
import { config } from "./config";

interface DecodedToken {
  userId: string;
  iat?: number;
  exp?: number;
}
function getJwtSecret() {
  if (!config.auth.jwtSecret) throw new Error("JWT_SECRET is required");
  return config.auth.jwtSecret;
}

export async function createCookie(userId: string) {
  const { accessTokenDuration, refreshTokenDuration } = config.auth;
  const secret = getJwtSecret();

  const accessToken = jwt.sign({ userId }, secret, { expiresIn: accessTokenDuration });
  const refreshToken = jwt.sign({ userId }, secret, { expiresIn: refreshTokenDuration });

  const cookie = await cookies()

  cookie.set('access_token', accessToken, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'strict',
    path: '/',
    maxAge: accessTokenDuration,
  });

  cookie.set('refresh_token', refreshToken, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'strict',
    path: '/',
    maxAge: refreshTokenDuration,
  });
}

export async function getUserFromToken() {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get('access_token')?.value as string;

    if (!accessToken) return null;
    const decoded = jwt.verify(accessToken, getJwtSecret()) as DecodedToken;

    const user = await getUserById(decoded.userId);
    if (!user) return null;

    return user;
  } catch (error) {
    console.error('Invalid token:', error);
    return null;
  }
}

export async function getDbUserId() {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get('access_token')?.value as string;
    if (!accessToken) return null;
    const decoded = jwt.verify(accessToken, getJwtSecret()) as jwt.JwtPayload;

    return decoded.userId;
  } catch (err) {
    console.error('Token không hợp lệ hoặc đã hết hạn:', err);
  }
}
