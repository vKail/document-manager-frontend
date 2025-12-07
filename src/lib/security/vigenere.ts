export const vigenereCipher = (text: string, key: string, isDecrypt: boolean = false): string => {
  if (!text || !key) return text;

  const result: string[] = [];
  let keyIndex = 0;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const charCode = char.charCodeAt(0);

    // Check if character is a letter
    if (/[a-zA-Z]/.test(char)) {
      const isUpperCase = charCode >= 65 && charCode <= 90;
      const base = isUpperCase ? 65 : 97;
      
      // Get key character shift (case insensitive)
      const keyChar = key[keyIndex % key.length];
      const keyShift = keyChar.toLowerCase().charCodeAt(0) - 97;

      let newCharCode: number;

      if (isDecrypt) {
        // Decrypt: (C - K + 26) % 26
        newCharCode = (charCode - base - keyShift + 26) % 26 + base;
      } else {
        // Encrypt: (P + K) % 26
        newCharCode = (charCode - base + keyShift) % 26 + base;
      }

      result.push(String.fromCharCode(newCharCode));
      keyIndex++;
    } else {
      // Keep non-alphabetic characters as is
      result.push(char);
    }
  }

  return result.join('');
};
