const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

// TODO: Re-add "associatedDomains": ["applinks:scopedin.app"] to app.json when Apple Developer account is set up
// (Required for universal links; it triggers code-signing requirement for simulator builds)
module.exports = require('./app.json');
