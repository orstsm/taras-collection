/* Conditional, single-row sale updates prevent lost stock changes across admins. */
(function(root){
 async function record(store,product,quantity){
  if(!Number.isSafeInteger(quantity)||quantity<1)throw new Error('Enter a whole number of pieces.');
  const stock=Number(product.stockQty),sold=Number(product.soldCount||0);
  if(product.stockQty==null||!Number.isSafeInteger(stock)||stock<quantity||!Number.isSafeInteger(sold)||sold<0||product.status!=='Available')throw new Error('Check availability and stock before recording this sale.');
  if(!store.supabase)throw new Error('Sign in to the store and try again.');
  const values={stockQty:stock-quantity,soldCount:sold+quantity,status:stock===quantity?'Sold Out':product.status};
  let query=store.supabase.from('products').update(values).eq('id',product.id).eq('stockQty',stock).eq('status',product.status);
  query=product.soldCount==null?query.is('soldCount',null):query.eq('soldCount',sold);
  const result=await query.select('id');
  if(result.error)throw new Error('Sale not confirmed. Refresh the catalog before retrying to avoid recording it twice.');
  if(result.data?.length!==1)throw new Error('This item changed or access was denied. Refresh the catalog and review it again.');
  Object.assign(product,values);store.saveData();return values;
 }
 if(typeof module!=='undefined')module.exports={record};root.TaraAdminSales={record};
})(typeof window!=='undefined'?window:globalThis);
