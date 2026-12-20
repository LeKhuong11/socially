import "server-only";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { getUserById } from "@/features/user/server/queries";
interface DecodedToken {
  userId: string;
  iat?: number;
  exp?: number;
}
const JWT_SECRET = process.env.JWT_SECRET as string;

export async function createCookie(userId: string) {
  const ACCESS_TOKEN_DURATION = parseInt(process.env.ACCESS_TOKEN_DURATION || "3600", 10);
  const REFRESH_TOKEN_DURATION = parseInt(process.env.REFRESH_TOKEN_DURATION || "604800", 10);

  const accessToken = jwt.sign({ userId }, JWT_SECRET, { expiresIn: ACCESS_TOKEN_DURATION });
  const refreshToken = jwt.sign({ userId }, JWT_SECRET, { expiresIn: REFRESH_TOKEN_DURATION });

  const cookie = await cookies()

  cookie.set('access_token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: parseInt(process.env.ACCESS_TOKEN_DURATION || "3600", 10),
  });

  cookie.set('refresh_token', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: parseInt(process.env.REFRESH_TOKEN_DURATION || "604800", 10),
  });
}

export async function getUserFromToken() {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get('access_token')?.value as string;

    if (!accessToken) return null;
    const decoded = jwt.verify(accessToken, JWT_SECRET) as DecodedToken;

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
    const decoded = jwt.verify(accessToken, JWT_SECRET) as jwt.JwtPayload;

    return decoded.userId;
  } catch (err) {
    console.error('Token không hợp lệ hoặc đã hết hạn:', err);
  }
}
