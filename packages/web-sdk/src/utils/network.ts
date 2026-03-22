type HttpClassification = {
  result:
    | 'success'
    | 'server_error'
    | 'client_error'
    | 'aborted'
    | 'offline'
    | 'cors_error'
    | 'network_error'
    | 'opaque_response';
  failurePhase: 'none' | 'transport';
  failureReason?: 'abort' | 'offline' | 'cors' | 'network';
};

type ParseClassification = {
  parseStatus: 'success' | 'parse_error';
  parseCategory?: 'json_parse_error' | 'invalid_content_type' | 'empty_body' | 'unknown_parse_error';
};

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError';
}

function getNavigatorOnlineStatus() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return undefined;
  }

  return navigator.onLine;
}

export function classifyHttpResult(status: number, error?: unknown, responseType?: ResponseType): HttpClassification {
  if (isAbortError(error)) {
    return {
      result: 'aborted',
      failurePhase: 'transport',
      failureReason: 'abort',
    };
  }

  if (status === 0) {
    const online = getNavigatorOnlineStatus();
    if (online === false) {
      return {
        result: 'offline',
        failurePhase: 'transport',
        failureReason: 'offline',
      };
    }

    if (error instanceof TypeError) {
      return {
        result: 'cors_error',
        failurePhase: 'transport',
        failureReason: 'cors',
      };
    }

    return {
      result: 'network_error',
      failurePhase: 'transport',
      failureReason: 'network',
    };
  }

  if (responseType === 'opaque') {
    return {
      result: 'opaque_response',
      failurePhase: 'none',
    };
  }

  if (status >= 500) {
    return {
      result: 'server_error',
      failurePhase: 'none',
    };
  }

  if (status >= 400) {
    return {
      result: 'client_error',
      failurePhase: 'none',
    };
  }

  return {
    result: 'success',
    failurePhase: 'none',
  };
}

export function classifyParseError(response: Response, error: unknown): ParseClassification {
  if (!error) {
    return { parseStatus: 'success' };
  }

  const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
  const contentLength = response.headers.get('content-length');

  if ((contentLength === '0' || response.status === 204 || response.status === 205) && error instanceof SyntaxError) {
    return {
      parseStatus: 'parse_error',
      parseCategory: 'empty_body',
    };
  }

  if (!contentType.includes('json')) {
    return {
      parseStatus: 'parse_error',
      parseCategory: 'invalid_content_type',
    };
  }

  if (error instanceof SyntaxError) {
    return {
      parseStatus: 'parse_error',
      parseCategory: 'json_parse_error',
    };
  }

  return {
    parseStatus: 'parse_error',
    parseCategory: 'unknown_parse_error',
  };
}
