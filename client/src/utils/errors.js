// Turns any error into a message a human can read.
export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error && error.isAxiosError) {
    if (error.code === 'ECONNABORTED') {
      return 'The server took too long to respond. Please try again.';
    }
    if (!error.response) {
      return 'Cannot reach the server. Check your internet connection and try again.';
    }
    if (error.response.data && error.response.data.message) {
      return error.response.data.message;
    }
    if (error.response.status === 429) {
      return 'Too many requests. Please wait a moment and try again.';
    }
  }
  return fallback;
};
