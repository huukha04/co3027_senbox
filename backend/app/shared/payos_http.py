import urllib.request


class _NoRedirects(urllib.request.HTTPRedirectHandler):
  def redirect_request(self, request, response, code, message, headers, new_url):
    # Merchant credentials must only reach the configured payOS API origin.
    return None


def open_payos_request(request: urllib.request.Request, *, timeout: float):
  return urllib.request.build_opener(_NoRedirects()).open(request, timeout=timeout)
