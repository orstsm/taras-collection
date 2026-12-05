const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fixture(respond) {
  const window = { addEventListener() {} };
  const log = [];
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/store.js'), 'utf8'), {
    window,
    console: { warn() {} }
  });
  const store = window.TaraStore;
  store.saveData = () => log.push({ saved: true });
  store.supabase = {
    from(table) {
      function write(operation, changes) {
        return {
          in(column, ids) {
            return {
              async select(fields) {
                const request = { table, operation, changes, column, ids: Array.from(ids), fields };
                log.push(request);
                return respond(request);
              }
            };
          }
        };
      }
      return { delete: () => write('delete'), update: changes => write('update', changes) };
    }
  };
  return { store, log };
}

test('A confirmed deletion changes only the selected ID, even when names match', async () => {
  const { store, log } = fixture(({ ids }) => ({ data: ids.map(id => ({ id })) }));
  store.data = { products: [{ id: 'one', name: 'Quartz' }, { id: 'two', name: 'Quartz' }] };
  const result = await store.deleteProduct('one');
  assert.deepEqual([...result], ['one']);
  assert.deepEqual(store.data.products.map(item => item.id), ['two']);
  assert.deepEqual(log[0], {
    table: 'products', operation: 'delete', changes: undefined, column: 'id', ids: ['one'], fields: 'id'
  });
});

test('Bulk edits write only requested fields and retain unconfirmed rows after a partial failure', async () => {
  const { store, log } = fixture(({ ids }) => ids.includes('item-20')
    ? { error: { message: 'Write unavailable' } }
    : { data: ids.slice(0, 19).map(id => ({ id })) });
  store.data = {
    products: Array.from({ length: 42 }, (_, index) => ({
      id: 'item-' + index, price: index + 100, featured: true, name: 'Piece ' + index, stockQty: 4
    }))
  };
  const result = await store.changeProducts(store.data.products.map(item => item.id), { price: 0, featured: false });
  assert.equal(result.size, 19);
  assert.deepEqual(log.map(entry => entry.ids?.length), [20, 20, undefined]);
  assert.deepEqual(log[0].changes, { price: 0, featured: false });
  assert.deepEqual(store.data.products[0], { id: 'item-0', price: 0, featured: false, name: 'Piece 0', stockQty: 4 });
  assert.equal(store.data.products[19].price, 119);
  assert.equal(store.data.products[20].price, 120);
  assert.equal(store.data.products[41].price, 141);
});

test('Unconfirmed story deletion keeps the story and skips the local save', async () => {
  const { store, log } = fixture(() => ({ data: [] }));
  const proof = { id: 'story-1', caption: 'Quartz' };
  store.data = { customerProofs: [proof] };
  assert.equal(await store.deleteProofFromCloud(proof.id), false);
  assert.deepEqual(store.data.customerProofs, [proof]);
  assert.equal(log[0].table, 'proofs');
  assert.equal(log.length, 1);
});
