import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0';

const SUPABASE_URL = 'https://zozixmoglkweqaftuhnh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_HG26_n25VNlGbB4sN34lDg_AymJuO5v';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (id) => document.getElementById(id);
let currentUser = null;
let currentRole = 'customer';
let agentProfiles = [];
let properties = [];
let ownerAnalytics = null;
const likedPropertyIds = new Set(JSON.parse(localStorage.getItem('emanuel_liked_properties') || '[]'));

$('year').textContent = new Date().getFullYear();
$('menuToggle').addEventListener('click', () => $('mainNav').classList.toggle('open'));
document.querySelectorAll('#mainNav a').forEach(a => a.addEventListener('click', () => $('mainNav').classList.remove('open')));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).close()));
$('loginOpen').addEventListener('click', () => showAuth('signin'));
$('signupOpen').addEventListener('click', () => showAuth('signup'));
function showAuth(mode='signin'){
  $('loginMessage').textContent=''; $('signupMessage').textContent='';
  $('loginForm').classList.toggle('hidden',mode!=='signin');
  $('signupForm').classList.toggle('hidden',mode!=='signup');
  $('authTitle').textContent=mode==='signup'?'Create your account':'Sign in';
  $('showSignIn').classList.toggle('active',mode==='signin');
  $('showSignUp').classList.toggle('active',mode==='signup');
  if(!$('loginDialog').open) $('loginDialog').showModal();
}
$('showSignIn').addEventListener('click',()=>showAuth('signin'));
$('showSignUp').addEventListener('click',()=>showAuth('signup'));

const money = (value) => value == null ? 'Price on request' : new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0}).format(value);
const locationText = p => [p.area,p.city,p.state].filter(Boolean).join(', ');
const slugify = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

function getVisitorId(){
  let id=localStorage.getItem('emanuel_visitor_id');
  if(!id){id=crypto.randomUUID();localStorage.setItem('emanuel_visitor_id',id);}
  return id;
}
async function recordSiteVisit(){
  try{
    const {error}=await supabase.from('site_visits').insert({visitor_id:getVisitorId(),page_path:location.pathname||'/'});
    if(error) console.warn('Visit tracking unavailable:',error.message);
  }catch(error){console.warn('Visit tracking unavailable:',error);}
}
recordSiteVisit();

async function mediaFor(ids) {
  if (!ids.length) return {};
  const {data} = await supabase.from('property_media').select('*').in('property_id',ids).order('sort_order');
  const grouped = {};
  for (const item of data || []) {
    const {data:publicData} = supabase.storage.from('property-media').getPublicUrl(item.storage_path);
    (grouped[item.property_id] ||= []).push({...item,url:publicData.publicUrl});
  }
  return grouped;
}
async function loadProperties() {
  const {data,error} = await supabase.from('properties').select('*').eq('status','available').order('featured',{ascending:false}).order('created_at',{ascending:false});
  if (error) { $('propertyGrid').innerHTML = '<div class="empty-state">Property listings are temporarily unavailable. Please contact our team.</div>'; return; }
  properties = data || [];
  const media = await mediaFor(properties.map(p=>p.id));
  properties.forEach(p=>p.media=media[p.id]||[]);
  renderProperties();
}
function renderProperties() {
  const type=$('filterType').value, location=$('filterLocation').value.toLowerCase(), listing=$('filterListing').value;
  const filtered=properties.filter(p=>(!type||p.property_type===type)&&(!listing||p.listing_type===listing)&&(!location||locationText(p).toLowerCase().includes(location)));
  if(!filtered.length){$('propertyGrid').innerHTML='<div class="empty-state">No matching properties yet. Contact us and we will help you find the right option.</div>';return;}
  $('propertyGrid').innerHTML=filtered.map(p=>{
    const cover=p.media.find(m=>m.media_type==='image')?.url;
    return `<article class="property-card" data-property="${p.id}"><div class="property-image">${cover?`<img src="${cover}" alt="${p.title}" loading="lazy">`:''}<span class="property-tag">${p.listing_type==='sale'?'For sale':p.listing_type}</span><button class="property-like ${likedPropertyIds.has(p.id)?'is-liked':''}" data-like="${p.id}" aria-label="Like ${escapeHtml(p.title)}">♥</button></div><div class="property-info"><h3>${escapeHtml(p.title)}</h3><div class="property-location">⌖ ${escapeHtml(locationText(p)||'Enugu, Nigeria')}</div><div class="property-bottom"><strong class="property-price">${money(p.price)}</strong><span class="property-type">${p.property_type}</span></div></div></article>`;
  }).join('');
  document.querySelectorAll('[data-property]').forEach(card=>card.addEventListener('click',()=>showProperty(card.dataset.property)));
  document.querySelectorAll('[data-like]').forEach(button=>button.addEventListener('click',async e=>{
    e.stopPropagation(); await likeProperty(button.dataset.like,button);
  }));
}
async function likeProperty(propertyId,button){
  if(likedPropertyIds.has(propertyId)){button.classList.add('is-liked');button.title='You already liked this property';return;}
  button.disabled=true;
  const {error}=await supabase.from('property_likes').insert({property_id:propertyId,visitor_id:getVisitorId()});
  button.disabled=false;
  if(error&&error.code!=='23505'){alert('Your like could not be saved. Please try again.');return;}
  likedPropertyIds.add(propertyId);
  localStorage.setItem('emanuel_liked_properties',JSON.stringify([...likedPropertyIds]));
  button.classList.add('is-liked');button.title='You liked this property';
}
function escapeHtml(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
$('searchForm').addEventListener('submit',e=>{e.preventDefault();renderProperties();$('properties').scrollIntoView({behavior:'smooth'});});
async function showProperty(id) {
  const p=properties.find(x=>x.id===id); if(!p)return;
  const mediaItems=p.media||[];
  const gallery=mediaItems.length?mediaItems.map((item,index)=>item.media_type==='video'
    ? `<div class="property-detail-media property-detail-video"><video controls playsinline preload="metadata" aria-label="${escapeHtml(p.title)} property walkthrough video ${index+1}"><source src="${item.url}"></video><span class="media-label">Property video</span></div>`
    : `<div class="property-detail-media"><img src="${item.url}" alt="${escapeHtml(item.alt_text||p.title)}" loading="lazy"></div>`).join('')
    : '<div class="property-image"></div>';
  const mapLocation=[p.address,locationText(p)].filter(Boolean).join(', ');
  const mapLink=mapLocation?`<a class="text-link property-map-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapLocation)}" target="_blank" rel="noopener noreferrer">View location on Google Maps ↗</a>`:'';
  $('propertyDetails').innerHTML=`<div class="detail-layout"><div class="property-detail-gallery">${gallery}</div><div><p class="eyebrow">${escapeHtml(p.property_type)} • ${escapeHtml(p.listing_type)}</p><h2>${escapeHtml(p.title)}</h2><p>⌖ ${escapeHtml([p.address,locationText(p)].filter(Boolean).join(', ')||'Location available on request')}</p>${mapLink}<div class="detail-price">${money(p.price)}</div><p>${escapeHtml(p.description||'Contact us for more information about this property.')}</p><p>${p.land_size?'Land / floor area: '+escapeHtml(p.land_size):''}</p><div class="detail-actions"><button class="btn btn-dark" id="enquireButton">Make an enquiry</button><button class="btn btn-outline-dark" id="inspectionButton">Request inspection</button></div><p class="form-message" id="detailMessage"></p><form id="enquiryForm" class="hidden"><label>Your name<input id="eName" required></label><label>Phone number<input id="ePhone" required></label><label>Email (optional)<input id="eEmail" type="email"></label><label>Message<textarea id="eMessage" rows="3"></textarea></label><button class="btn btn-gold">Send enquiry</button></form><form id="inspectionForm" class="hidden"><label>Your name<input id="iName" required></label><label>Phone number<input id="iPhone" required></label><label>Email (optional)<input id="iEmail" type="email"></label><label>Preferred date<input id="iDate" type="date"></label><label>Preferred time<input id="iTime" placeholder="e.g. 10:00 AM"></label><button class="btn btn-gold">Request inspection</button></form></div></div>`;
  $('propertyDialog').showModal();
  $('enquireButton').onclick=()=>{$('enquiryForm').classList.remove('hidden');$('inspectionForm').classList.add('hidden');};
  $('inspectionButton').onclick=()=>{$('inspectionForm').classList.remove('hidden');$('enquiryForm').classList.add('hidden');};
  $('enquiryForm').onsubmit=async e=>{e.preventDefault();const {error}=await supabase.from('enquiries').insert({property_id:p.id,customer_name:$('eName').value,customer_phone:$('ePhone').value,customer_email:$('eEmail').value||null,message:$('eMessage').value});$('detailMessage').textContent=error?'Could not send. Please WhatsApp or call us.':'Thank you. Your enquiry has been sent.';if(!error)e.target.reset();};
  $('inspectionForm').onsubmit=async e=>{e.preventDefault();const {error}=await supabase.from('inspection_requests').insert({property_id:p.id,customer_name:$('iName').value,customer_phone:$('iPhone').value,customer_email:$('iEmail').value||null,preferred_date:$('iDate').value||null,preferred_time:$('iTime').value||null});$('detailMessage').textContent=error?'Could not send. Please WhatsApp or call us.':'Your inspection request has been sent.';if(!error)e.target.reset();};
}
$('loginForm').onsubmit=async e=>{
  e.preventDefault(); $('loginMessage').textContent='Signing in…';
  const {data,error}=await supabase.auth.signInWithPassword({email:$('loginEmail').value.trim(),password:$('loginPassword').value});
  if(error){$('loginMessage').textContent=error.message;return;}
  currentUser=data.user; await routeAuthenticatedUser('loginMessage');
};
$('signupForm').onsubmit=async e=>{
  e.preventDefault(); $('signupMessage').textContent='Creating your account…';
  const {data,error}=await supabase.auth.signUp({email:$('signupEmail').value.trim(),password:$('signupPassword').value,options:{data:{full_name:$('signupName').value.trim()}}});
  if(error){$('signupMessage').textContent=error.message;return;}
  if(data.session&&data.user){currentUser=data.user;await routeAuthenticatedUser('signupMessage');}
  else{$('signupMessage').textContent='Account created. Check your email to confirm your address, then return here and sign in.';}
};
async function routeAuthenticatedUser(messageId){
  const {data:profile,error}=await supabase.from('profiles').select('role,full_name').eq('id',currentUser.id).single();
  if(error){$(messageId).textContent='Signed in, but your account profile could not be loaded. Please try again.';return;}
  if(profile?.role==='owner'||profile?.role==='agent'){currentRole=profile.role;await openDashboard(profile);return;}
  $(messageId).textContent='You are signed in successfully. This account is a customer account and does not have dashboard access.';
}
async function openDashboard(profile){
  $('loginDialog').close();
  $('dashboardDialog').showModal();
  const isOwner=currentRole==='owner';
  $('dashboardTitle').textContent=isOwner?'Owner dashboard':'Agent workspace';
  $('agentsTab').classList.toggle('hidden',!isOwner);
  $('customersTab').classList.toggle('hidden',!isOwner);
  $('overviewTab').classList.toggle('hidden',!isOwner);
  $('assignAgentField').classList.toggle('hidden',!isOwner);
  if(isOwner){await loadAgentProfiles();loadOwnerAnalytics();}
  loadOwnerListings();loadOwnerEnquiries();loadOwnerInspections();loadPayments();
  if(!isOwner)document.querySelector('[data-tab="listings"]').click();
}
supabase.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;});
$('logoutButton').onclick=async()=>{await supabase.auth.signOut();currentUser=null;$('dashboardDialog').close();};
document.querySelectorAll('[data-tab]').forEach(btn=>btn.onclick=()=>{
  document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===btn));
  ['overview','listings','enquiries','inspections','customers','payments','agents'].forEach(name=>$('dashboard'+name[0].toUpperCase()+name.slice(1)).classList.toggle('hidden',name!==btn.dataset.tab));
  if(btn.dataset.tab==='overview'||btn.dataset.tab==='customers')loadOwnerAnalytics();
  if(btn.dataset.tab==='listings')loadOwnerListings();
  if(btn.dataset.tab==='enquiries')loadOwnerEnquiries();
  if(btn.dataset.tab==='inspections')loadOwnerInspections();
  if(btn.dataset.tab==='payments')loadPayments();
  if(btn.dataset.tab==='agents')loadAgentProfiles();
});
async function loadOwnerAnalytics(){
  ['metricCustomers','metricVisits','metricVisitors','metricLikes','metricUsers'].forEach(id=>$(id).textContent='…');
  const {data,error}=await supabase.rpc('get_owner_dashboard_analytics');
  if(error){$('propertyLikeStats').innerHTML='<p>Analytics could not be loaded. '+escapeHtml(error.message)+'</p>';return;}
  ownerAnalytics=data;
  $('metricCustomers').textContent=Number(data.customer_count||0).toLocaleString();
  $('metricVisits').textContent=Number(data.total_visits||0).toLocaleString();
  $('metricVisitors').textContent=Number(data.unique_visitors||0).toLocaleString();
  $('metricLikes').textContent=Number(data.total_likes||0).toLocaleString();
  $('metricUsers').textContent=Number(data.total_users||0).toLocaleString();
  const liked=data.property_likes||[];
  $('propertyLikeStats').innerHTML=liked.length?liked.map(x=>'<div class="analytics-like-row"><span>'+escapeHtml(x.title||'Property')+'</span><strong>'+Number(x.likes).toLocaleString()+' ♥</strong></div>').join(''):'<p>No property likes recorded yet.</p>';
  const customers=(data.users||[]).filter(x=>x.role==='customer');
  $('ownerCustomers').innerHTML=customers.length?customers.map(u=>'<div class="owner-row customer-row"><div><strong>'+escapeHtml(u.full_name||'Unnamed customer')+'</strong><small>'+escapeHtml(u.email||'No email')+' · '+escapeHtml(u.phone||'No phone')+'</small></div><small>Joined '+(u.created_at?new Date(u.created_at).toLocaleDateString():'—')+'</small></div>').join(''):'<p>No customer accounts registered yet.</p>';
}
async function loadOwnerListings(){
  const {data,error}=await supabase.from('properties').select('*').order('created_at',{ascending:false});
  if(error){$('ownerListings').innerHTML='<p>Could not load listings: '+escapeHtml(error.message)+'</p>';return;}
  const rows=data||[];
  $('ownerListings').innerHTML=rows.map(p=>{const agent=agentProfiles.find(a=>a.id===p.assigned_agent_id);return `<div class="owner-row"><div><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(locationText(p))} · ${p.status} · ${money(p.price)}${p.assigned_agent_id?' · Agent: '+escapeHtml(agent?.full_name||'Assigned agent'):''}</small></div><div><button data-edit="${p.id}">Edit</button> <button data-delete="${p.id}">Delete</button></div></div>`;}).join('')||'<p>No properties added yet.</p>';
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editProperty(rows.find(p=>p.id===b.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteProperty(b.dataset.delete));
}
function editProperty(p){$('propertyForm').classList.remove('hidden');$('propertyFormTitle').textContent='Edit property';$('editPropertyId').value=p.id;$('pTitle').value=p.title;$('pType').value=p.property_type;$('pListing').value=p.listing_type;$('pPrice').value=p.price||'';$('pState').value=p.state||'Enugu';$('pCity').value=p.city||'';$('pArea').value=p.area||'';$('pAddress').value=p.address||'';$('pSize').value=p.land_size||'';$('pStatus').value=p.status;$('pDescription').value=p.description||'';$('pAssignedAgent').value=p.assigned_agent_id||'';}
async function deleteProperty(id){if(!confirm('Delete this property and its media records?'))return;const {error}=await supabase.from('properties').delete().eq('id',id);if(error)alert(error.message);else loadOwnerListings();}
$('newPropertyButton').onclick=()=>{$('propertyForm').classList.remove('hidden');$('propertyForm').reset();$('pState').value='Enugu';$('pAssignedAgent').value='';$('editPropertyId').value='';$('propertyFormTitle').textContent='Add a property';};
$('cancelProperty').onclick=()=>$('propertyForm').classList.add('hidden');
$('propertyForm').onsubmit=async e=>{
  e.preventDefault();$('propertyMessage').textContent='Saving…';
  const id=$('editPropertyId').value;
  const payload={title:$('pTitle').value,slug:slugify($('pTitle').value)+'-'+Math.random().toString(36).slice(2,7),property_type:$('pType').value,listing_type:$('pListing').value,price:$('pPrice').value?Number($('pPrice').value):null,state:$('pState').value||'Enugu',city:$('pCity').value||null,area:$('pArea').value||null,address:$('pAddress').value||null,land_size:$('pSize').value||null,status:$('pStatus').value,description:$('pDescription').value||null,updated_at:new Date().toISOString()};
  if(!id)payload.created_by=currentUser.id;
  if(currentRole==='owner')payload.assigned_agent_id=$('pAssignedAgent').value||null;
  else payload.assigned_agent_id=currentUser.id;
  const result=id?await supabase.from('properties').update(payload).eq('id',id).select().single():await supabase.from('properties').insert(payload).select().single();
  if(result.error){$('propertyMessage').textContent=result.error.message;return;}
  const propertyId=result.data.id;
  for(const file of [...$('pMedia').files]){const path=`${propertyId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'-')}`;const upload=await supabase.storage.from('property-media').upload(path,file,{upsert:false,contentType:file.type});if(!upload.error){await supabase.from('property_media').insert({property_id:propertyId,media_type:file.type.startsWith('video/')?'video':'image',storage_path:path,alt_text:file.name});}}
  $('propertyMessage').textContent='Property saved.';$('propertyForm').classList.add('hidden');$('propertyForm').reset();await loadOwnerListings();await loadProperties();
};
async function loadOwnerEnquiries(){const {data}=await supabase.from('enquiries').select('*,properties(title)').order('created_at',{ascending:false});$('ownerEnquiries').innerHTML=(data||[]).map(x=>`<div class="owner-row"><div><strong>${escapeHtml(x.customer_name)} · ${escapeHtml(x.customer_phone)}</strong><small>${escapeHtml(x.properties?.title||'General enquiry')} · ${escapeHtml(x.message||'')} · ${new Date(x.created_at).toLocaleString()}</small></div><select data-enquiry-status="${x.id}"><option value="new" ${x.status==='new'?'selected':''}>New</option><option value="contacted" ${x.status==='contacted'?'selected':''}>Contacted</option><option value="closed" ${x.status==='closed'?'selected':''}>Closed</option></select></div>`).join('')||'<p>No enquiries yet.</p>';document.querySelectorAll('[data-enquiry-status]').forEach(s=>s.onchange=async()=>{await supabase.from('enquiries').update({status:s.value}).eq('id',s.dataset.enquiryStatus);});}
async function loadOwnerInspections(){const {data}=await supabase.from('inspection_requests').select('*,properties(title)').order('created_at',{ascending:false});$('ownerInspections').innerHTML=(data||[]).map(x=>`<div class="owner-row"><div><strong>${escapeHtml(x.customer_name)} · ${escapeHtml(x.customer_phone)}</strong><small>${escapeHtml(x.properties?.title||'Property')} · ${escapeHtml(x.preferred_date||'Date not set')} ${escapeHtml(x.preferred_time||'')}</small></div><select data-inspection-status="${x.id}"><option value="pending" ${x.status==='pending'?'selected':''}>Pending</option><option value="confirmed" ${x.status==='confirmed'?'selected':''}>Confirmed</option><option value="completed" ${x.status==='completed'?'selected':''}>Completed</option><option value="cancelled" ${x.status==='cancelled'?'selected':''}>Cancelled</option></select></div>`).join('')||'<p>No inspection requests yet.</p>';document.querySelectorAll('[data-inspection-status]').forEach(s=>s.onchange=async()=>{await supabase.from('inspection_requests').update({status:s.value}).eq('id',s.dataset.inspectionStatus);});}
async function loadAgentProfiles(){
  if(currentRole!=='owner')return;
  const {data,error}=await supabase.from('profiles').select('id,full_name,email,phone,created_at').eq('role','agent').order('created_at',{ascending:false});
  if(error){$('agentList').innerHTML='<p>Could not load agents: '+escapeHtml(error.message)+'</p>';return;}
  agentProfiles=data||[];
  $('agentList').innerHTML=agentProfiles.length?agentProfiles.map(a=>`<div class="owner-row"><div><strong>${escapeHtml(a.full_name||'Agent')}</strong><small>${escapeHtml(a.email||'No email')} · ${escapeHtml(a.phone||'No phone')} · Joined ${new Date(a.created_at).toLocaleDateString()}</small></div><span class="status-pill">Agent account</span></div>`).join(''):'<p>No agents have been invited yet.</p>';
  $('pAssignedAgent').innerHTML='<option value="">Unassigned</option>'+agentProfiles.map(a=>'<option value="'+a.id+'">'+escapeHtml(a.full_name||a.email||'Agent')+'</option>').join('');
}
$('agentForm').onsubmit=async e=>{
  e.preventDefault();$('agentMessage').textContent='Sending invitation…';
  const {data,error}=await supabase.functions.invoke('invite-agent',{body:{full_name:$('agentName').value.trim(),email:$('agentEmail').value.trim(),phone:$('agentPhone').value.trim()}});
  if(error||data?.error){$('agentMessage').textContent=data?.error||error.message||'Invitation failed.';return;}
  $('agentMessage').textContent='Invitation sent to '+data.agent.email+'. The agent can set their password from the email link.';
  $('agentForm').reset();await loadAgentProfiles();
};
let dashboardProperties=[];
async function setPaymentPropertyOptions(){
  const {data,error}=await supabase.from('properties').select('id,title,area,city,state').order('title');
  if(error){$('payProperty').innerHTML='<option value="">Property list unavailable</option>';return;}
  dashboardProperties=data||[];
  const options=dashboardProperties.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.title)+' — '+escapeHtml([p.area,p.city,p.state].filter(Boolean).join(', '))+'</option>').join('');
  $('payProperty').innerHTML=(currentRole==='owner'?'<option value="">General / no property</option>':'<option value="">Select an assigned property</option>')+options;
}
async function loadPayments(){
  const {data,error}=await supabase.from('payments').select('*,properties(title)').order('received_on',{ascending:false}).order('created_at',{ascending:false});
  if(error){$('paymentHistory').innerHTML='<p>Payment records could not be loaded: '+escapeHtml(error.message)+'</p>';return;}
  const rows=data||[];
  const received=rows.filter(p=>p.status==='received').reduce((sum,p)=>sum+Number(p.amount||0),0);
  const pending=rows.filter(p=>p.status==='pending').reduce((sum,p)=>sum+Number(p.amount||0),0);
  $('paymentReceivedTotal').textContent=money(received);$('paymentPendingTotal').textContent=money(pending);
  $('paymentHistory').innerHTML=rows.length?rows.map(p=>`<div class="owner-row payment-row"><div><strong>${escapeHtml(p.customer_name)} · ${money(p.amount)}</strong><small>${escapeHtml(p.properties?.title||'General payment')} · ${escapeHtml(p.payment_type.replace('_',' '))} · ${escapeHtml(p.payment_method.replace('_',' '))} · ${new Date(p.received_on+'T00:00:00').toLocaleDateString()} · ${escapeHtml(p.reference||'No reference')}</small></div><select data-payment-status="${p.id}"><option value="received" ${p.status==='received'?'selected':''}>Received</option><option value="pending" ${p.status==='pending'?'selected':''}>Pending</option><option value="reversed" ${p.status==='reversed'?'selected':''}>Reversed</option></select></div>`).join(''):'<p>No payment records yet.</p>';
  document.querySelectorAll('[data-payment-status]').forEach(s=>s.onchange=async()=>{const {error}=await supabase.from('payments').update({status:s.value,updated_at:new Date().toISOString()}).eq('id',s.dataset.paymentStatus);if(error)alert(error.message);else loadPayments();});
  await setPaymentPropertyOptions();
}
$('payDate').value=new Date().toISOString().slice(0,10);
$('paymentForm').onsubmit=async e=>{
  e.preventDefault();$('paymentMessage').textContent='Saving payment record…';
  const propertyId=$('payProperty').value||null;
  if(currentRole==='agent'&&!propertyId){$('paymentMessage').textContent='Agents must select one of their assigned properties.';return;}
  const payload={customer_name:$('payCustomer').value.trim(),customer_phone:$('payPhone').value.trim()||null,property_id:propertyId,amount:Number($('payAmount').value),payment_type:$('payType').value,payment_method:$('payMethod').value,received_on:$('payDate').value,reference:$('payReference').value.trim()||null,notes:$('payNotes').value.trim()||null,status:$('payStatus').value,recorded_by:currentUser.id};
  const {error}=await supabase.from('payments').insert(payload);
  if(error){$('paymentMessage').textContent=error.message;return;}
  $('paymentMessage').textContent='Payment record saved.';$('paymentForm').reset();$('payDate').value=new Date().toISOString().slice(0,10);await loadPayments();
};

loadProperties();
