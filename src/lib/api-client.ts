import axios, { InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { useAuthStore } from '@/stores/auth-store';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const VIGENERE_KEY = process.env.NEXT_PUBLIC_VIGENERE_KEY || 'vigenerecontra'; // Fallback to known backend key

// Vigenère Cipher Utility
export const vigenereCipher = (text: string, key: string, isDecrypt: boolean = false): string => {
  let result = '';
  let keyIndex = 0;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    
    if (/[a-zA-Z]/.test(char)) {
      const base = char === char.toUpperCase() ? 65 : 97;
      const keyChar = key[keyIndex % key.length];
      const keyShift = keyChar.toLowerCase().charCodeAt(0) - 97;
      
      let newCode;
      if (isDecrypt) {
        newCode = (char.charCodeAt(0) - base - keyShift + 26) % 26;
      } else {
        newCode = (char.charCodeAt(0) - base + keyShift) % 26;
      }
      
      result += String.fromCharCode(newCode + base);
      keyIndex++;
    } else {
      result += char;
    }
  }
  
  return result;
};

// Axios Instance
export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  // CRITICAL: Disable default JSON parsing to handle raw encrypted strings
  transformResponse: [(data) => data],
});

// Request Interceptor
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Check if data is FormData (robust check)
    const isFormData = config.data instanceof FormData || 
      (config.data && typeof config.data === 'object' && config.data.constructor && config.data.constructor.name === 'FormData');

    // Skip encryption for FormData
    if (isFormData) {
      if (config.headers['Content-Type'] === 'application/json') {
        delete config.headers['Content-Type'];
      }
      return config;
    }

    // Encrypt JSON payload
    if (config.data && typeof config.data === 'object') {
      const jsonString = JSON.stringify(config.data);
      const encrypted = vigenereCipher(jsonString, VIGENERE_KEY, false);
      // Backend expects wrapped object
      const payload = JSON.stringify({ data: encrypted });
      config.data = payload;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // Handle Blob (PDF) or empty/non-string responses
    if (response.config.responseType === 'blob' || typeof response.data !== 'string') {
      return response;
    }

    const rawData = response.data.trim();

    try {
        // Hybrid Strategy:
        // 1. Try to see if it matches valid JSON pattern for wrapped data: {"data": "..."}
        // We use a regex or simple check because JSON.parse on a raw encrypted string might fail or result in garbage.
        if (rawData.startsWith('{"data":"') || rawData.startsWith("{'data':'")) {
             // It's likely wrapped
             const parsed = JSON.parse(rawData);
             if (parsed.data && typeof parsed.data === 'string') {
                 const decrypted = vigenereCipher(parsed.data, VIGENERE_KEY, true);
                 response.data = JSON.parse(decrypted);
                 return response;
             }
        }
        
        // 2. If it is NOT wrapped (or parsing failed), assume it is a RAW encrypted string.
        // Attempt to decrypt directly.
        // Note: Raw encrypted string is NOT valid JSON usually, so it just looks like text.
        // However, if the backend sends valid JSON that is NOT wrapped, we should check that too.
        
        // Decrypt the raw string
        const decryptedRaw = vigenereCipher(rawData, VIGENERE_KEY, true);
        
        // Try to parse the decrypted result
        // If it parses to JSON, then it was a raw encrypted string.
        try {
            response.data = JSON.parse(decryptedRaw);
        } catch {
             // If decrypted result is not JSON, maybe the original rawData was just plain JSON (unencrypted error or public data)?
             // Fallback: Try parsing the original rawData
             try {
                 response.data = JSON.parse(rawData);
                 // If this works, then it was unencrypted JSON.
             } catch {
                 // Nothing worked. Return raw string/garbage.
                 // response.data remains as string
             }
        }

    } catch (e) {
      console.error('Decryption/Parsing failed', e);
      // Attempt best-effort parsing if possible, or leave as is
      try {
          response.data = JSON.parse(rawData);
      } catch { /* ignore */ }
    }

    return response;
  },
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      const isLoginRequest = error.config?.url?.includes('/auth/login');
      const isLoginPage = typeof window !== 'undefined' && window.location.pathname === '/login';

      if (!isLoginRequest && !isLoginPage) {
        useAuthStore.getState().logout();
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);
