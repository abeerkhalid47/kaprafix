import { MongoClient, Db } from 'mongodb';

const uri = process.env.MONGODB_URI;
const options = {};

let client: MongoClient;
let clientPromise: Promise<MongoClient> | null = null;

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

if (uri) {
  if (process.env.NODE_ENV === 'development') {
    if (!global._mongoClientPromise) {
      client = new MongoClient(uri, options);
      global._mongoClientPromise = client.connect();
    }
    clientPromise = global._mongoClientPromise;
  } else {
    client = new MongoClient(uri, options);
    clientPromise = client.connect();
  }
}

export async function getDb(customDbName?: string): Promise<Db> {
  if (!isMongoConfigured() || !clientPromise) {
    throw new Error(
      'MONGODB_URI environment variable is missing. Please set it in your .env file.'
    );
  }

  const connected = await clientPromise;
  const dbName = customDbName || process.env.MONGODB_DB || 'kaprafix';
  return connected.db(dbName);
}

export default clientPromise;
