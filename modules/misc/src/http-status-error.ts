const statusToNumber = {
  /**
   * The payload sent by the caller is not well-structured (JSON syntax errors, endpoint name could not be determined,
   * etc.)
   */
  'Bad Request': 400,
  /**
   * The requested resource could not be found. This status is used in two scenarios:
   * 1. The resource genuinely does not exist
   * 2. The resource exists but the caller lacks authorization to access it (used instead of 403
   *    Forbidden to prevent information disclosure)
   */
  'Not Found': 404,
  /**
   * The request could not be completed due to a conflict with the current state of the target resource.
   * This status is typically used when a resource state would be affected in a way that's not allowed.
   * Common scenarios include:
   * - Resource already exists (when trying to create it)
   * - Resource was modified by another client in the meantime (version conflict)
   * - Resource state doesn't allow the requested operation (e.g., trying to delete a non-empty directory)
   */
  Conflict: 409,
  /**
   * The request's content does not allow the callee to process it. E.g., it does not pass Zod scheme
   * parsing/validation.
   */
  'Unprocessable Content': 422,
  /**
   * The caller did not provide valid authentication credentials. This status is also referred to as "Unauthenticated"
   * (see https://developer.mozilla.org/en-US/docs/Web/HTTP/Status#client_error_responses). Common scenarios include:
   * - Missing authentication (Authorization header not provided)
   * - Invalid authentication (malformed Bearer token)
   * - Expired authentication (Bearer token has expired)
   */
  Unauthorized: 401,
  /**
   * The server encountered an unexpected condition that prevented it from fulfilling the request.
   * This is a generic server-side error response when no more specific status code is appropriate.
   * Common scenarios include:
   * - Unhandled exceptions in the server code
   * - Database connection failures
   * - Unexpected system resource constraints (e.g., out of memory)
   * - Third-party service integration failures
   * - Configuration errors
   */
  'Internal Server Error': 500,
}

export class HttpStatusError extends Error {
  constructor(private readonly status: keyof typeof statusToNumber, customMessage?: string) {
    super(customMessage ?? status)

    this.name = 'HttpStatusError'
    Object.setPrototypeOf(this, HttpStatusError.prototype)
  }

  get statusCode(): number {
    return statusToNumber[this.status]
  }
}

/*
For future reference, here are a few examples for error emitted by Github:

$ curl -X POST -H "Accept: application/vnd.github.v3+json"  -H "Authorization: Bearer ${GITHUB_TOKEN}"  https://api.github.com/repos/moojo-tech/antelope/issues  -d '{ "labels": ["nonexistent-label-123"], "assignees": ["definitely-not-a-real-user-789"]}'
{
  "message": "Invalid request.\n\n\"title\" wasn't supplied.",
  "documentation_url": "https://docs.github.com/rest/issues/issues#create-an-issue",
  "status": "422"
}
$ curl -X GET  -H "Accept: application/vnd.github.v3+json" -H "Authorization: Bearer YOUR_GITHUB_TOKEN"  https://api.github.com/repos/moojo-tech/badger/issues  -d '{ "state": "open", "labels": ["bug"], "sort": "created", "direction": "desc", "since": "2024-01-01T00:00:00Z"}'
{
  "message": "Bad credentials",
  "documentation_url": "https://docs.github.com/rest",
  "status": "401"
}
$ curl -H "Accept: application/vnd.github.v3+json"      https://api.github.com/repos/imaman/build-raptor/contents?ref=xyz
{
  "message": "No commit found for the ref xyz",
  "documentation_url": "https://docs.github.com/v3/repos/contents/",
  "status": "404"
}

$ curl -X POST -H "Accept: application/vnd.github.v3+json"  -H "Authorization: Bearer ${GITHUB_TOKEN}"  https://api.github.com/repos/{owner}/{repo}/issues  -d '{ "title": "", "labels": ["nonexistent-label-123"], "assignees": ["definitely-not-a-real-user-789"]}'
{
  "message": "Not Found",
  "documentation_url": "https://docs.github.com/rest/issues/issues#create-an-issue",
  "status": "404"
}

*/
