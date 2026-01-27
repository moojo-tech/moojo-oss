import { errorLike } from '@moojo/misc-constructs'

/**
 * Checks if the provided URL points to a valid image
 * @param imageUrl The URL to check
 * @returns True if the URL points to a valid image, false otherwise
 */
export async function isValidImageUrl(
  imageUrl: undefined | string,
): Promise<{ success: false; reason: string } | { success: true }> {
  if (!imageUrl) {
    return {
      success: false,
      reason: 'no URL',
    }
  }

  try {
    const response = await fetch(imageUrl, { method: 'HEAD' })
    if (!response.ok) {
      return {
        success: false,
        reason: `response status is !ok (${response.status})`,
      }
    }
    const contentType = response.headers.get('content-type')
    if (!contentType?.startsWith('image/')) {
      return {
        success: false,
        reason: `bad content type (${contentType})`,
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    return {
      success: false,
      reason: `fetching error - ${errorLike(error).message}`,
    }
  }
}
