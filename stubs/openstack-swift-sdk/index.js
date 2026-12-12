'use strict';

// techdocs-node requires this module whatever publisher is configured, and constructs a client
// only for techdocs.publisher.type 'openStackSwift'. Fail loudly if that is ever configured.
class SwiftClient {
  constructor() {
    throw new Error(
      'The OpenStack Swift TechDocs publisher is not available in this build; see stubs/openstack-swift-sdk',
    );
  }
}

module.exports = { SwiftClient };
