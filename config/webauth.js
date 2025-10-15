const { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } = require('@simplewebauthn/server');
const { isoBase64URL, isoUint8Array } = require('@simplewebauthn/server/helpers');

class WebAuthnConfig {
  constructor() {
    this.rpID = process.env.DOMAIN || 'localhost';
    this.rpName = process.env.APP_NAME || 'Express Starter';
    this.origin = process.env.BASE_URL || `http://localhost:${process.env.PORT || 8080}`;
  }

  async generateRegistrationOptions(user) {
    return await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpID,
      userID: user._id.toString(),
      userName: user.email,
      userDisplayName: user.profile.name || user.email,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });
  }

  async generateAuthenticationOptions() {
    return await generateAuthenticationOptions({
      rpID: this.rpID,
      userVerification: 'preferred',
    });
  }

  async verifyRegistrationResponse(attestationResponse, expectedChallenge) {
    return await verifyRegistrationResponse({
      response: attestationResponse,
      expectedChallenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpID,
    });
  }

  async verifyAuthenticationResponse(assertionResponse, expectedChallenge, credential) {
    return await verifyAuthenticationResponse({
      response: assertionResponse,
      expectedChallenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpID,
      authenticator: {
        credentialID: isoBase64URL.toBuffer(credential.credentialID),
        credentialPublicKey: isoUint8Array.fromHex(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports,
      },
    });
  }
}

module.exports = new WebAuthnConfig();