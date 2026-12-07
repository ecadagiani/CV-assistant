import BPromise from 'bluebird';

export function BPromisify<Value>(promise: Promise<Value>): BPromise<Value> {
  return new BPromise((resolve, reject) => {
    promise.then(resolve).catch(reject);
  });
}
