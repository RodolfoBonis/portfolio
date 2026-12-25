import { createError } from 'h3'

/**
 * Address of the RbLab public API, set in the Helm values. There is no default on purpose: a
 * missing variable must fail loudly instead of sending readers to an API that no longer exists.
 */
export function cmsBaseUrl(name: 'BLOG_API_URL' | 'PORTFOLIO_API_URL'): string {
  const url = process.env[name]?.trim().replace(/\/$/, '')
  if (!url) {
    throw createError({
      statusCode: 503,
      message: `${name} is unset. Check the Helm values.`,
    })
  }
  return url
}
