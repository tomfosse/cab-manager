export interface ShowcaseDemo {
  slug: string
  expiresAt: string
  session: { accessToken: string; refreshToken: string }
}
