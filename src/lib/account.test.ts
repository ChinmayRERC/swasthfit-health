// Self-check for user ID / password sign-in helpers. Run: npm test
import assert from 'node:assert/strict'
import { authEmail, checkId, checkPassword, displayId, friendlyError, ID_DOMAIN } from './account.ts'

assert.equal(authEmail('  Ravi_K '), `ravi_k@${ID_DOMAIN}`)
assert.equal(authEmail('Me@Example.com'), 'me@example.com')
assert.equal(displayId(`ravi_k@${ID_DOMAIN}`), 'ravi_k')
assert.equal(displayId('me@example.com'), 'me@example.com')
assert.equal(checkId('ravi_k'), '')
assert.equal(checkId('me@example.com'), '')
assert.match(checkId(''), /Enter/)
assert.match(checkId('ab'), /3 to 30/)
assert.match(checkId('ravi k'), /letters, numbers/)
assert.match(checkId('.ravi'), /start with/)
assert.match(checkId('me@x'), /email/)
assert.equal(checkPassword('longenough'), '')
assert.match(checkPassword('short'), /at least 8/)
assert.match(checkPassword('longenough', 'different1'), /match/)
assert.equal(friendlyError('Invalid login credentials', 'signin', false), 'Wrong user ID or password.')
assert.match(friendlyError('User already registered', 'signup', false), /user ID already has an account/)
assert.match(friendlyError('Email not confirmed', 'signin', true), /link we emailed/)
console.log('account: all checks passed')
