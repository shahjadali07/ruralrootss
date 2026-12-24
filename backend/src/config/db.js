const mongoose = require("mongoose");
const env = require("./env");

if (!globalThis.__ruralrootsMongoose) {
  globalThis.__ruralrootsMongoose = {
    conn: null,
    promise: null,
    uri: null,
  };
}

const cached = globalThis.__ruralrootsMongoose;

async function connectDB(uri = env.mongodbUri) {
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not configured.");
  }

  if (mongoose.connection.readyState === 1 && cached.uri === uri) {
    cached.conn = mongoose.connection;
    return cached.conn;
  }

  if (cached.promise && cached.uri === uri) {
    return cached.promise;
  }

  mongoose.set("strictQuery", true);

  cached.uri = uri;
  cached.promise = mongoose
    .connect(uri, {
      autoIndex: true,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    })
    .then((m) => {
      cached.conn = m.connection;
      if (env.nodeEnv !== "test") {
        console.log(`MongoDB connected: ${m.connection.host}`);
      }
      return m.connection;
    })
    .catch((err) => {
      cached.promise = null;
      cached.conn = null;
      throw err;
    });

  return cached.promise;
}

async function disconnectDB() {
  cached.promise = null;
  cached.conn = null;
  cached.uri = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = { connectDB, disconnectDB };
