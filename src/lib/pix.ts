// PIX EMV Payload Generator for CNPJ key
function crc16(str: string): string {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
      else crc = (crc << 1) & 0xFFFF;
    }
  }
  return (crc & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
}

function tlv(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, '0')}${value}`;
}

export function generatePixPayload(amount: number, description: string = 'Licenca IA Roleta'): string {
  const cnpj = '50463334000170'; // CNPJ sem formatação
  
  // Merchant Account Information (ID 26)
  const gui = tlv('00', 'BR.GOV.BCB.PIX');
  const key = tlv('01', cnpj);
  const merchantAccount = tlv('26', gui + key);
  
  // Build payload without CRC
  let payload = '';
  payload += tlv('00', '01'); // Payload Format Indicator
  payload += merchantAccount;
  payload += tlv('52', '0000'); // Merchant Category Code
  payload += tlv('53', '986'); // Transaction Currency (BRL)
  payload += tlv('54', amount.toFixed(2)); // Transaction Amount
  payload += tlv('58', 'BR'); // Country Code
  payload += tlv('59', 'IA ROLETA'); // Merchant Name
  payload += tlv('60', 'SAO PAULO'); // Merchant City
  const txid = description.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 25);
  payload += tlv('62', tlv('05', txid)); // Additional Data
  
  // Add CRC placeholder
  payload += '6304';
  
  // Calculate CRC16
  const crcValue = crc16(payload);
  payload = payload.slice(0, -4) + '6304' + crcValue;
  
  return payload;
}
