'use strict';

(function (global) {
  let memoryToken = null;

  function setToken(token) {
    memoryToken = token || null;
  }

  function getToken() {
    return memoryToken;
  }

  async function request(path, options) {
    const opts = options || {};
    const headers = Object.assign(
      {
        Accept: 'application/json',
      },
      opts.headers || {}
    );

    if (opts.body !== undefined && !(opts.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    if (memoryToken) {
      headers['Authorization'] = 'Bearer ' + memoryToken;
    }

    const response = await fetch('/api' + path, {
      method: opts.method || 'GET',
      cache: 'no-store',
      headers: headers,
      body:
        opts.body !== undefined
          ? opts.body instanceof FormData
            ? opts.body
            : JSON.stringify(opts.body)
          : undefined,
    });

    if (opts.rawResponse) {
      if (!response.ok) {
        let errMsg = 'Permintaan gagal (' + response.status + ')';
        try {
          const j = await response.json();
          if (j && j.error) errMsg = j.error;
        } catch (_) {}
        throw new Error(errMsg);
      }
      return response;
    }

    const data = await response.json().catch(function () {
      return {};
    });

    if (!response.ok) {
      const error = new Error(data.error || 'Terjadi kesalahan pada server (' + response.status + ')');
      error.status = response.status;
      throw error;
    }

    return data;
  }

  global.SigapApi = {
    setToken: setToken,
    getToken: getToken,
    request: request,
  };
})(window);
