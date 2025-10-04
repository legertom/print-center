'use strict';

const axios = require('axios');

const DEFAULT_SCOPE = 'read:user_id read:districts read:schools read:teachers read:students';
const USER_AGENT = 'CleverPrintApp/1.0';

function buildAvailableData({ accessToken, cleverData }) {
  return {
    authInfo: {
      token: `${accessToken.substring(0, 20)}...`,
      tokenType: 'Bearer',
      scopes: 'District SSO - Basic Access',
    },
    me: cleverData.user,
    userProfile: cleverData.profile,
    district: cleverData.district,
    schools: { count: 0, data: [], available: false },
    teachers: { count: 0, data: [], available: false },
    students: { count: 0, data: [], available: false },
    sections: { count: 0, data: [], available: false },
    myTeacherSections: { count: 0, data: [], available: false },
  };
}

function buildProcessingHtml(availableData) {
  const serialized = JSON.stringify(availableData);
  return `<!DOCTYPE html>
<html>
<head>
    <title>Clever Login Success</title>
    <script id="clever-data" type="application/json">${serialized}</script>
    <script>
        console.log('=== BROWSER DEBUG START ===');
        console.log('Processing login page loaded at:', new Date().toISOString());
        console.log('DIAGNOSTIC: Script tag method being used');
        
        function updateStatus(message) {
            var statusDiv = document.getElementById('status');
            if (statusDiv) {
                statusDiv.innerHTML += '<p>' + message + '</p>';
            }
            console.log('STATUS:', message);
        }
        
        window.addEventListener('DOMContentLoaded', function() {
            console.log('DIAGNOSTIC: DOMContentLoaded fired');
            updateStatus('DOM loaded, starting data processing...');
            
            try {
                updateStatus('Step 1: Getting data from script tag...');
                var scriptTag = document.getElementById('clever-data');
                console.log('DIAGNOSTIC: Script tag found:', !!scriptTag);
                
                if (!scriptTag) {
                    throw new Error('Script tag with data not found');
                }
                
                updateStatus('Step 2: Parsing JSON from script tag...');
                var cleverData = JSON.parse(scriptTag.textContent);
                console.log('DIAGNOSTIC: Data parsed successfully, keys:', Object.keys(cleverData));
                updateStatus('Step 3: JSON parsed successfully, keys: ' + Object.keys(cleverData).join(', '));
                
                updateStatus('Step 4: Converting to JSON string for storage...');
                var jsonString = JSON.stringify(cleverData);
                console.log('DIAGNOSTIC: JSON string length:', jsonString.length);
                
                updateStatus('Step 5: Storing in localStorage...');
                localStorage.setItem('cleverData', jsonString);
                updateStatus('Step 6: Data stored successfully!');
                
                updateStatus('Step 7: Redirecting in 2 seconds...');
                setTimeout(function() {
                    console.log('DIAGNOSTIC: About to redirect');
                    updateStatus('Step 8: Redirecting now...');
                    window.location.href = '/?login=success';
                }, 2000);
                
            } catch (error) {
                console.error('=== BROWSER ERROR ===', error);
                console.error('DIAGNOSTIC: Error occurred at:', new Date().toISOString());
                updateStatus('ERROR: ' + error.message);
                updateStatus('Error stack: ' + (error.stack || 'No stack trace'));
                
                var errorDiv = document.createElement('div');
                errorDiv.style.cssText = 'background: #ffe6e6; border: 1px solid #ff0000; padding: 10px; margin: 10px 0; border-radius: 4px;';
                errorDiv.innerHTML = '<strong>Error Details:</strong><br>' +
                                   'Message: ' + error.message + '<br>' +
                                   'Stack: ' + (error.stack || 'No stack trace');
                document.body.appendChild(errorDiv);
                
                setTimeout(function() {
                    window.location.href = '/?login=error&message=' + encodeURIComponent(error.message);
                }, 3000);
            }
        });
        
        console.log('DIAGNOSTIC: Script tag executed immediately');
    </script>
</head>
<body>
    <h2>🔄 Processing Clever Login...</h2>
    <div id="status">
        <p>Initializing...</p>
    </div>
    <p><small>Debug info will appear above. If redirect fails, <a href="/?login=success">click here</a>.</small></p>
    
    <div id="diagnostic-info" style="margin-top: 20px; padding: 10px; background: #f0f0f0; border-radius: 4px; font-family: monospace; font-size: 12px;">
        <strong>Diagnostic Info:</strong><br>
        Timestamp: <span id="page-timestamp"></span><br>
        User Agent: <span id="user-agent"></span><br>
        Local Storage Available: <span id="localStorage-available"></span>
    </div>
    
    <script>
        document.getElementById('page-timestamp').textContent = new Date().toISOString();
        document.getElementById('user-agent').textContent = navigator.userAgent;
        try {
            localStorage.setItem('test', 'test');
            localStorage.removeItem('test');
            document.getElementById('localStorage-available').textContent = 'YES';
        } catch (e) {
            document.getElementById('localStorage-available').textContent = 'NO - ' + e.message;
        }
    </script>
</body>
</html>`;
}

class AuthService {
  /**
   * @param {object} options
   * @param {object} options.config
   * @param {object} options.config.clever
   * @param {string} options.config.clever.clientId
   * @param {string} options.config.clever.clientSecret
   * @param {string} options.config.clever.redirectUri
   * @param {string} options.config.clever.baseUrl
   * @param {string} options.config.clever.apiUrl
   * @param {string} [options.config.scope]
   * @param {import('axios').AxiosInstance} [options.httpClient]
   * @param {object} [options.logger]
   * @param {import('./user-service').UserService} [options.userService]
   */
  constructor({ config, httpClient, logger, userService }) {
    if (!config || !config.clever) {
      throw new Error('AuthService requires a config.clever object');
    }

    const required = ['clientId', 'clientSecret', 'redirectUri', 'baseUrl', 'apiUrl'];
    const missing = required.filter((key) => !config.clever[key]);
    if (missing.length > 0) {
      throw new Error(`AuthService missing required config keys: ${missing.join(', ')}`);
    }

    this.config = {
      ...config,
      scope: config.scope || DEFAULT_SCOPE,
    };
    this.logger = logger;
    this.userService = userService;
    this.httpClient =
      httpClient ||
      axios.create({
        timeout: 10000,
        headers: {
          'User-Agent': USER_AGENT,
        },
      });

    if (!this.userService) {
      this.log('warn', 'UserService not configured; Clever logins will not be persisted.');
    }
  }

  log(level, message, meta) {
    if (this.logger && typeof this.logger[level] === 'function') {
      this.logger[level](message, meta);
      return;
    }

    if (level === 'error') {
      console.error(`[AuthService] ${message}`, meta || '');
    } else {
      console.log(`[AuthService] ${message}`, meta || '');
    }
  }

  createAuthorizationUrl({ state } = {}) {
    const { baseUrl, clientId, redirectUri } = this.config.clever;
    const url = new URL('/oauth/authorize', baseUrl);
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', this.config.scope);

    if (state) {
      url.searchParams.set('state', state);
    }

    return url.toString();
  }

  async exchangeCodeForToken(code) {
    if (!code || typeof code !== 'string' || code.length < 10) {
      throw new Error('Invalid authorization code');
    }

    const { baseUrl, clientId, clientSecret, redirectUri } = this.config.clever;

    try {
      this.log('info', 'Exchanging authorization code for token');
      const response = await this.httpClient.post(
        `${baseUrl}/oauth/tokens`,
        {
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': USER_AGENT,
          },
        },
      );

      return response.data;
    } catch (error) {
      this.log('error', 'Failed to exchange authorization code', {
        message: error.message,
        status: error.response?.status,
        payload: error.response?.data,
      });
      throw error;
    }
  }

  async fetchCleverUserData(accessToken) {
    if (!accessToken) {
      throw new Error('Missing access token for Clever data fetch');
    }

    const { apiUrl } = this.config.clever;
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      'User-Agent': USER_AGENT,
    };

    try {
      this.log('info', 'Fetching Clever user metadata');
      const userResponse = await this.httpClient.get(`${apiUrl}/me`, {
        headers,
      });

      const userId = userResponse.data?.data?.id;
      const districtId = userResponse.data?.data?.district;

      if (!userId || !districtId) {
        throw new Error('Invalid user data structure - missing user ID or district ID');
      }

      const [profileResponse, districtResponse] = await Promise.all([
        this.httpClient.get(`${apiUrl}/users/${userId}`, {
          headers,
        }),
        this.httpClient.get(`${apiUrl}/districts/${districtId}`, {
          headers,
        }),
      ]);

      return {
        user: userResponse.data,
        profile: profileResponse.data,
        district: districtResponse.data,
      };
    } catch (error) {
      this.log('error', 'Error fetching Clever data', {
        message: error.message,
        status: error.response?.status,
        payload: error.response?.data,
      });
      throw error;
    }
  }

  async handleCallback(code) {
    const tokenData = await this.exchangeCodeForToken(code);
    const accessToken = tokenData?.access_token;

    if (!accessToken) {
      throw new Error('No access token received from Clever');
    }

    this.log('info', 'Access token retrieved from Clever', {
      accessTokenLength: accessToken.length,
    });

    const cleverData = await this.fetchCleverUserData(accessToken);
    const availableData = buildAvailableData({ accessToken, cleverData });
    const html = buildProcessingHtml(availableData);

    let persistenceResult = null;
    let sessionPayload = null;

    if (this.userService) {
      persistenceResult = await this.userService.upsertUserFromCleverData({ cleverData });
      sessionPayload = this.userService.buildSessionPayload(persistenceResult);
      this.log('info', 'User persisted and session payload generated', {
        userId: persistenceResult.user.id,
        districtId: persistenceResult.district.id,
        personas: persistenceResult.personas,
      });
    }

    return {
      availableData,
      html,
      tokenData,
      cleverData,
      persistence: persistenceResult,
      session: sessionPayload,
    };
  }

  async logout(req, res) {
    if (req?.session) {
      await new Promise((resolve) => {
        req.session.destroy(() => resolve());
      });
    }

    const cookieName = this.config?.session?.cookieName || 'pc.sid';
    if (res?.clearCookie) {
      res.clearCookie(cookieName, {
        httpOnly: true,
        secure: Boolean(this.config?.session?.secureCookies),
        sameSite: this.config?.session?.secureCookies ? 'none' : 'lax',
      });
    }
  }
}

function createAuthService(options) {
  return new AuthService(options);
}

module.exports = {
  AuthService,
  createAuthService,
};