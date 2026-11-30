'use strict';
const crypto = require('crypto');
const CODES = { 'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', Assam: 'AS', Bihar: 'BR', Chhattisgarh: 'CG', Goa: 'GA', Gujarat: 'GJ', Haryana: 'HR', 'Himachal Pradesh': 'HP', Jharkhand: 'JH', Karnataka: 'KA', Kerala: 'KL', 'Madhya Pradesh': 'MP', Maharashtra: 'MH', Manipur: 'MN', Meghalaya: 'ML', Mizoram: 'MZ', Nagaland: 'NL', Odisha: 'OD', Punjab: 'PB', Rajasthan: 'RJ', Sikkim: 'SK', 'Tamil Nadu': 'TN', Telangana: 'TS', Tripura: 'TR', 'Uttar Pradesh': 'UP', Uttarakhand: 'UK', 'West Bengal': 'WB', 'Andaman & Nicobar Islands': 'AN', Chandigarh: 'CH', 'Dadra & Nagar Haveli and Daman & Diu': 'DD', Delhi: 'DL', 'Jammu & Kashmir': 'JK', Ladakh: 'LA', Lakshadweep: 'LD', Puducherry: 'PY' };
/* Reference format: 2 letters (state code) + 4-digit year + 10 random digits = 16 characters, e.g. MH20261234567890 */
function newReference(state) {
  const code = CODES[state] || 'IN';
  const rnd = String(crypto.randomInt(0, 1e10)).padStart(10, '0');
  return `${code}${new Date().getFullYear()}${rnd}`;
}
const REFERENCE_RE = /^[A-Z]{2}\d{14}$/;
module.exports = { newReference, REFERENCE_RE, STATE_CODES: CODES };
