import axios from 'axios'

export function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const responseMessage: unknown = error.response?.data
    if (typeof responseMessage === 'string') return responseMessage
    if (responseMessage && typeof responseMessage === 'object') {
      if ('errorMessage' in responseMessage) return String(responseMessage.errorMessage)
      if ('detail' in responseMessage) return String(responseMessage.detail)
      if ('message' in responseMessage) return String(responseMessage.message)
    }
    return error.response?.status === 401
      ? 'Your session is no longer valid. Please sign in again.'
      : 'The request could not be completed. Please try again.'
  }
  return 'Something went wrong. Please try again.'
}
