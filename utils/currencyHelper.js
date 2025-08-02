class CurrencyHelper {
  
  // Currency configuration
  static currencies = {
    'GBP': { symbol: '£', name: 'British Pound', position: 'before' },
    'USD': { symbol: '$', name: 'US Dollar', position: 'before' },
    'EUR': { symbol: '€', name: 'Euro', position: 'before' },
    'CAD': { symbol: 'C$', name: 'Canadian Dollar', position: 'before' },
    'AUD': { symbol: 'A$', name: 'Australian Dollar', position: 'before' },
    'JPY': { symbol: '¥', name: 'Japanese Yen', position: 'before' },
    'CHF': { symbol: 'CHF', name: 'Swiss Franc', position: 'after' },
    'SEK': { symbol: 'kr', name: 'Swedish Krona', position: 'after' },
    'NOK': { symbol: 'kr', name: 'Norwegian Krone', position: 'after' },
    'DKK': { symbol: 'kr', name: 'Danish Krone', position: 'after' }
  };

  // Format amount with currency
  static format(amount, currencyCode = 'GBP') {
    const currency = this.currencies[currencyCode];
    if (!currency) {
      return `${amount.toFixed(2)} ${currencyCode}`;
    }

    const formattedAmount = amount.toFixed(2);
    
    if (currency.position === 'before') {
      return `${currency.symbol}${formattedAmount}`;
    } else {
      return `${formattedAmount} ${currency.symbol}`;
    }
  }

  // Get currency symbol
  static getSymbol(currencyCode = 'GBP') {
    return this.currencies[currencyCode]?.symbol || currencyCode;
  }

  // Get currency name
  static getName(currencyCode = 'GBP') {
    return this.currencies[currencyCode]?.name || currencyCode;
  }

  // Get all available currencies
  static getAllCurrencies() {
    return Object.keys(this.currencies).map(code => ({
      code,
      symbol: this.currencies[code].symbol,
      name: this.currencies[code].name
    }));
  }

  // Check if currency is valid
  static isValid(currencyCode) {
    return this.currencies.hasOwnProperty(currencyCode);
  }

  // Format for display in templates (Pug helper)
  static formatForTemplate(amount, user) {
    const currencyCode = user?.settings?.preferredCurrency || 'GBP';
    return this.format(amount, currencyCode);
  }
}

module.exports = CurrencyHelper;