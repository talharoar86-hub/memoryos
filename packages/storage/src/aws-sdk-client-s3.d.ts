declare module '@aws-sdk/client-s3' {
  export class S3Client {
    constructor(config: unknown);
    send(command: unknown): Promise<any>;
  }
  export class PutObjectCommand {
    constructor(input: unknown);
  }
  export class GetObjectCommand {
    constructor(input: unknown);
  }
  export class DeleteObjectCommand {
    constructor(input: unknown);
  }
  export class HeadObjectCommand {
    constructor(input: unknown);
  }
}
