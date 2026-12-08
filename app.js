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
const locationText = p => [p.area,p.state].filter(Boolean).join(', ');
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
  const {data,error} = await supabase.from('properties').select('id,title,slug,description,property_type,listing_type,price,currency,state,area,bedrooms,bathrooms,toilets,land_size,features,status,featured,created_at').eq('status','available').order('featured',{ascending:false}).order('created_at',{ascending:false});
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
    const previewVideo=p.media.find(m=>m.media_type==='video')?.url;
    const mediaPreview=previewVideo?`<video src="${previewVideo}" autoplay muted loop playsinline webkit-playsinline preload="auto" aria-label="${escapeHtml(p.title)} property video" style="width:100%;height:100%;object-fit:cover;display:block"></video>`:cover?`<img src="${cover}" alt="${escapeHtml(p.title)}" loading="lazy">`:'';
    return `<article class="property-card" data-property="${p.id}"><div class="property-image">${mediaPreview}<span class="property-tag">${p.listing_type==='sale'?'For sale':p.listing_type}</span><button class="property-like ${likedPropertyIds.has(p.id)?'is-liked':''}" data-like="${p.id}" aria-label="Like ${escapeHtml(p.title)}">♥</button></div><div class="property-info"><h3>${escapeHtml(p.title)}</h3><div class="property-location">⌖ ${escapeHtml(locationText(p)||'Enugu, Nigeria')}</div><div class="property-bottom"><strong class="property-price">${money(p.price)}</strong><span class="property-type">${p.property_type}</span></div></div></article>`;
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
    ? `<div class="property-detail-media property-detail-video"><video controls autoplay muted loop playsinline webkit-playsinline preload="auto" aria-label="${escapeHtml(p.title)} property walkthrough video ${index+1}"><source src="${item.url}"></video><span class="media-label">Property video</span></div>`
    : `<div class="property-detail-media"><img src="${item.url}" alt="${escapeHtml(item.alt_text||p.title)}" loading="lazy"></div>`).join('')
    : '<div class="property-image"></div>';
  $('propertyDetails').innerHTML=`<div class="detail-layout"><div class="property-detail-gallery">${gallery}</div><div><p class="eyebrow">${escapeHtml(p.property_type)} • ${escapeHtml(p.listing_type)}</p><h2>${escapeHtml(p.title)}</h2><p>⌖ ${escapeHtml(locationText(p)||'Location available on request')}</p><div class="detail-price">${money(p.price)}</div><p>${escapeHtml(p.description||'Contact us for more information about this property.')}</p><p>${p.land_size?'Land / floor area: '+escapeHtml(p.land_size):''}</p><div class="detail-actions"><button class="btn btn-dark" id="enquireButton">Make an enquiry</button><button class="btn btn-outline-dark" id="inspectionButton">Request inspection</button></div><p class="form-message" id="detailMessage"></p><form id="enquiryForm" class="hidden"><label>Your name<input id="eName" required></label><label>Phone number<input id="ePhone" required></label><label>Email (optional)<input id="eEmail" type="email"></label><label>Message<textarea id="eMessage" rows="3"></textarea></label><button class="btn btn-gold">Send enquiry</button></form><form id="inspectionForm" class="hidden"><label>Your name<input id="iName" required></label><label>Phone number<input id="iPhone" required></label><label>Email (optional)<input id="iEmail" type="email"></label><label>Preferred date<input id="iDate" type="date"></label><label>Preferred time<input id="iTime" placeholder="e.g. 10:00 AM"></label><button class="btn btn-gold">Request inspection</button></form></div></div>`;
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
  $('marketingTab').classList.toggle('hidden',!isOwner);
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
  ['overview','listings','enquiries','inspections','customers','payments','agents','marketing'].forEach(name=>$('dashboard'+name[0].toUpperCase()+name.slice(1)).classList.toggle('hidden',name!==btn.dataset.tab));
  if(btn.dataset.tab==='overview'||btn.dataset.tab==='customers')loadOwnerAnalytics();
  if(btn.dataset.tab==='listings')loadOwnerListings();
  if(btn.dataset.tab==='enquiries')loadOwnerEnquiries();
  if(btn.dataset.tab==='inspections')loadOwnerInspections();
  if(btn.dataset.tab==='payments')loadPayments();
  if(btn.dataset.tab==='agents')loadAgentProfiles();
  if(btn.dataset.tab==='marketing')loadMarketingProperties();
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
  const {data,error}=await supabase.from('properties').select('id,title,slug,description,property_type,listing_type,price,currency,state,area,bedrooms,bathrooms,toilets,land_size,features,status,featured,created_by,created_at,updated_at,assigned_agent_id').order('created_at',{ascending:false});
  if(error){$('ownerListings').innerHTML='<p>Could not load listings: '+escapeHtml(error.message)+'</p>';return;}
  const rows=data||[];
  $('ownerListings').innerHTML=rows.map(p=>{const agent=agentProfiles.find(a=>a.id===p.assigned_agent_id);return `<div class="owner-row"><div><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(locationText(p))} · ${p.status} · ${money(p.price)}${p.assigned_agent_id?' · Agent: '+escapeHtml(agent?.full_name||'Assigned agent'):''}</small></div><div><button data-edit="${p.id}">Edit</button> <button data-delete="${p.id}">Delete</button></div></div>`;}).join('')||'<p>No properties added yet.</p>';
  document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editProperty(rows.find(p=>p.id===b.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteProperty(b.dataset.delete));
}
function editProperty(p){$('propertyForm').classList.remove('hidden');$('propertyFormTitle').textContent='Edit property';$('editPropertyId').value=p.id;$('pTitle').value=p.title;$('pType').value=p.property_type;$('pListing').value=p.listing_type;$('pPrice').value=p.price||'';$('pState').value=p.state||'Enugu';$('pArea').value=p.area||'';$('pSize').value=p.land_size||'';$('pStatus').value=p.status;$('pDescription').value=p.description||'';$('pAssignedAgent').value=p.assigned_agent_id||'';}
async function deleteProperty(id){if(!confirm('Delete this property and its media records?'))return;const {error}=await supabase.from('properties').delete().eq('id',id);if(error)alert(error.message);else loadOwnerListings();}
$('newPropertyButton').onclick=()=>{$('propertyForm').classList.remove('hidden');$('propertyForm').reset();$('pState').value='Enugu';$('pAssignedAgent').value='';$('editPropertyId').value='';$('propertyFormTitle').textContent='Add a property';};
$('cancelProperty').onclick=()=>$('propertyForm').classList.add('hidden');
$('propertyForm').onsubmit=async e=>{
  e.preventDefault();$('propertyMessage').textContent='Saving…';
  const id=$('editPropertyId').value;
  const payload={title:$('pTitle').value,slug:slugify($('pTitle').value)+'-'+Math.random().toString(36).slice(2,7),property_type:$('pType').value,listing_type:$('pListing').value,price:$('pPrice').value?Number($('pPrice').value):null,state:$('pState').value||'Enugu',city:null,area:$('pArea').value||null,address:null,land_size:$('pSize').value||null,status:$('pStatus').value,description:$('pDescription').value||null,updated_at:new Date().toISOString()};
  if(!id)payload.created_by=currentUser.id;
  if(currentRole==='owner')payload.assigned_agent_id=$('pAssignedAgent').value||null;
  else payload.assigned_agent_id=currentUser.id;
  const result=id?await supabase.from('properties').update(payload).eq('id',id).select('id,title,slug,description,property_type,listing_type,price,currency,state,area,bedrooms,bathrooms,toilets,land_size,features,status,featured,created_by,created_at,updated_at,assigned_agent_id').single():await supabase.from('properties').insert(payload).select('id,title,slug,description,property_type,listing_type,price,currency,state,area,bedrooms,bathrooms,toilets,land_size,features,status,featured,created_by,created_at,updated_at,assigned_agent_id').single();
  if(result.error){$('propertyMessage').textContent=result.error.message;return;}
  const propertyId=result.data.id;
  const mediaFiles=[...$('pMedia').files];
  const maxMediaSize=100*1024*1024;
  const allowedMediaTypes=['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm','video/quicktime'];
  for(const file of mediaFiles){
    const guessedType=file.type||({mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',avif:'image/avif'}[file.name.split('.').pop().toLowerCase()]||'');
    if(file.size>maxMediaSize){$('propertyMessage').textContent='Property details saved, but "'+file.name+'" is larger than the 100 MB upload limit. Choose a smaller video and attach it using Edit property.';await loadOwnerListings();await loadProperties();return;}
    if(!allowedMediaTypes.includes(guessedType)){$('propertyMessage').textContent='Property details saved, but "'+file.name+'" has an unsupported format. Use MP4, WebM or MOV video, or JPG, PNG, WebP or AVIF images.';await loadOwnerListings();await loadProperties();return;}
    const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'-');
    const path=`${propertyId}/${Date.now()}-${safeName}`;
    const upload=await supabase.storage.from('property-media').upload(path,file,{upsert:false,contentType:guessedType});
    if(upload.error){$('propertyMessage').textContent='Property details saved, but "'+file.name+'" could not upload: '+upload.error.message+'. Reopen Edit property and attach the video again.';await loadOwnerListings();await loadProperties();return;}
    const mediaInsert=await supabase.from('property_media').insert({property_id:propertyId,media_type:guessedType.startsWith('video/')?'video':'image',storage_path:path,alt_text:file.name});
    if(mediaInsert.error){await supabase.storage.from('property-media').remove([path]);$('propertyMessage').textContent='The file uploaded, but its media record could not be saved: '+mediaInsert.error.message+'. Please retry from Edit property.';await loadOwnerListings();await loadProperties();return;}
  }
  $('propertyMessage').textContent=mediaFiles.length?'Property and media saved successfully.':'Property saved successfully.';
  $('propertyForm').classList.add('hidden');$('propertyForm').reset();await loadOwnerListings();await loadProperties();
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
  if(error||data?.error){
    let detail=data?.error||error?.message||'Invitation failed.';
    if(error?.context&&typeof error.context.json==='function'){try{const body=await error.context.clone().json();if(body?.error)detail=body.error;}catch{}}
    console.error('Agent invitation failed:',error||data);
    $('agentMessage').textContent=detail;return;
  }
  $('agentMessage').textContent='Invitation sent to '+data.agent.email+'. The agent can set their password from the email link.';
  $('agentForm').reset();await loadAgentProfiles();
};
let dashboardProperties=[];
async function setPaymentPropertyOptions(){
  const {data,error}=await supabase.from('properties').select('id,title,area,state').order('title');
  if(error){$('payProperty').innerHTML='<option value="">Property list unavailable</option>';return;}
  dashboardProperties=data||[];
  const options=dashboardProperties.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.title)+' — '+escapeHtml([p.area,p.state].filter(Boolean).join(', '))+'</option>').join('');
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


/* Owner-only marketing centre */
let marketingProperties=[];
let selectedMarketingIds=new Set();
let marketingSlides=[];
const publicListingsUrl=()=>new URL('./#properties',location.href).href;
async function loadMarketingProperties(){
  $('marketingPropertyList').innerHTML='<p>Loading available properties…</p>';
  const {data,error}=await supabase.from('properties').select('id,title,slug,description,property_type,listing_type,price,currency,state,area,bedrooms,bathrooms,toilets,land_size,features,status,featured,created_at').eq('status','available').order('created_at',{ascending:false});
  if(error){$('marketingPropertyList').innerHTML='<p>Could not load properties: '+escapeHtml(error.message)+'</p>';return;}
  marketingProperties=data||[];
  const media=await mediaFor(marketingProperties.map(p=>p.id));
  marketingProperties.forEach(p=>p.media=media[p.id]||[]);
  selectedMarketingIds=new Set([...selectedMarketingIds].filter(id=>marketingProperties.some(p=>p.id===id)));
  renderMarketingPicker();
}
function renderMarketingPicker(){
  $('marketingPropertyList').innerHTML=marketingProperties.length?marketingProperties.map(p=>`<label class="marketing-property-option"><input type="checkbox" data-marketing-pick="${p.id}" ${selectedMarketingIds.has(p.id)?'checked':''}><span><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml([p.area,p.state].filter(Boolean).join(', '))} · ${money(p.price)}</small></span></label>`).join(''):'<p>No available properties found. Add or mark a property as Available first.</p>';
  document.querySelectorAll('[data-marketing-pick]').forEach(input=>input.onchange=()=>{
    if(input.checked){if(selectedMarketingIds.size>=8){input.checked=false;$('marketingMessage').textContent='A carousel can contain a maximum of 8 properties.';return;}selectedMarketingIds.add(input.dataset.marketingPick);}
    else selectedMarketingIds.delete(input.dataset.marketingPick);
    $('marketingMessage').textContent=selectedMarketingIds.size+' property/properties selected.';
  });
}
$('refreshMarketing').onclick=loadMarketingProperties;
function marketingCaptionFor(rows){
  const lines=rows.map((p,i)=>`${i+1}. ${p.title} — ${money(p.price)} | ${[p.area,p.state].filter(Boolean).join(', ')}`);
  return `PROPERTY OPPORTUNITIES YOU SHOULD SEE! 🏡\n\nExplore these listings from E-Manuel Homes & Investments:\n\n${lines.join('\n')}\n\nInterested in any of them? Contact our team on WhatsApp: https://wa.me/2347032764883\n\nSee more properties: ${publicListingsUrl()}\n\n#EnuguRealEstate #PropertyForSale #RealEstateNigeria #LandForSale #HomesAndInvestments`;
}
$('buildCarousel').onclick=()=>{
  const rows=marketingProperties.filter(p=>selectedMarketingIds.has(p.id));
  if(rows.length<2){$('marketingMessage').textContent='Select at least two properties to create a carousel.';return;}
  marketingSlides=rows;
  $('marketingCaption').value=marketingCaptionFor(rows);
  $('marketingPreview').innerHTML=rows.map((p,i)=>{
    const cover=p.media.find(m=>m.media_type==='image')?.url||'';
    return `<article class="marketing-slide-preview"><div class="marketing-slide-image" ${cover?'style="background-image:url(\''+escapeHtml(cover)+'\')"':''}><span>${i+1} / ${rows.length}</span><b>E-M</b></div><div class="marketing-slide-copy"><small>${escapeHtml(p.listing_type==='sale'?'FOR SALE':p.listing_type.toUpperCase())} · ${escapeHtml(p.property_type.toUpperCase())}</small><strong>${escapeHtml(p.title)}</strong><span>${escapeHtml([p.area,p.state].filter(Boolean).join(', '))}</span><b>${escapeHtml(money(p.price))}</b></div></article>`;
  }).join('')+`<article class="marketing-slide-preview marketing-cta-preview"><div class="marketing-cta-inner"><span>E-M</span><small>E-MANUEL HOMES & INVESTMENTS</small><strong>YOUR NEXT PROPERTY<br>COULD BE HERE.</strong><p>See more properties for sale and rent.</p><b>VIEW ALL LISTINGS ↗</b></div></article>`;
  $('marketingMessage').textContent=rows.length+' property slides and one See More Properties slide created.';
  $('downloadCarousel').disabled=false;$('shareWhatsApp').disabled=false;$('shareFacebook').disabled=false;
};
function wrapCanvasText(ctx,text,maxWidth){
  const words=String(text||'').split(/\s+/);let line='',lines=[];
  for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}
  if(line)lines.push(line);return lines;
}
function roundedRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
async function loadCanvasImage(url){
  if(!url)return null;
  return new Promise(resolve=>{const img=new Image();img.crossOrigin='anonymous';img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=url;});
}
async function makeMarketingCanvas(p,index,total){
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
  const ctx=canvas.getContext('2d');
  const bg=ctx.createLinearGradient(0,0,1080,1350);bg.addColorStop(0,'#142237');bg.addColorStop(1,'#080f1b');ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350);
  const cover=p.media.find(m=>m.media_type==='image')?.url;
  const img=await loadCanvasImage(cover);
  if(img){const scale=Math.max(1080/img.width,760/img.height),w=img.width*scale,h=img.height*scale;ctx.save();ctx.beginPath();ctx.rect(0,0,1080,760);ctx.clip();ctx.drawImage(img,(1080-w)/2,(760-h)/2,w,h);ctx.restore();const shade=ctx.createLinearGradient(0,500,0,760);shade.addColorStop(0,'rgba(7,13,22,0)');shade.addColorStop(1,'rgba(7,13,22,.72)');ctx.fillStyle=shade;ctx.fillRect(0,0,1080,760);}
  else{ctx.fillStyle='#263a53';ctx.fillRect(0,0,1080,760);ctx.fillStyle='#c9a76a';ctx.font='600 46px Georgia';ctx.fillText('PROPERTY OPPORTUNITY',78,380);}
  ctx.fillStyle='#c9a76a';ctx.font='700 27px Arial';ctx.fillText('E-MANUEL HOMES & INVESTMENTS',70,820);
  ctx.fillStyle='#f7f3eb';ctx.font='600 60px Georgia';let y=920;
  for(const line of wrapCanvasText(ctx,p.title,930).slice(0,2)){ctx.fillText(line,70,y);y+=72;}
  ctx.fillStyle='#c5cfdd';ctx.font='30px Arial';const loc=[p.area,p.state].filter(Boolean).join(', ');ctx.fillText(loc.slice(0,52),70,y+12);
  ctx.fillStyle='#e4c58d';ctx.font='700 42px Arial';ctx.fillText(money(p.price),70,y+100);
  ctx.fillStyle='#aab6c7';ctx.font='25px Arial';ctx.fillText((p.listing_type||'').toUpperCase()+' · '+(p.property_type||'').toUpperCase(),70,1190);
  ctx.fillStyle='#f7f3eb';ctx.font='700 28px Arial';ctx.fillText('WHATSAPP 07032764883',70,1270);
  ctx.fillStyle='#c9a76a';ctx.font='24px Arial';ctx.textAlign='right';ctx.fillText((index+1)+' / '+total,1010,1270);ctx.textAlign='left';
  return canvas;
}
$('downloadCarousel').onclick=async()=>{
  if(!marketingSlides.length)return;
  $('marketingMessage').textContent='Preparing high-resolution advert images…';
  for(let i=0;i<marketingSlides.length;i++){
    const canvas=await makeMarketingCanvas(marketingSlides[i],i,marketingSlides.length);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(blob){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='emanuel-property-'+(i+1)+'.png';a.click();URL.revokeObjectURL(url);}
  }
  const cta=document.createElement('canvas');cta.width=1080;cta.height=1350;const ctx=cta.getContext('2d');const g=ctx.createLinearGradient(0,0,1080,1350);g.addColorStop(0,'#182a42');g.addColorStop(1,'#080f1b');ctx.fillStyle=g;ctx.fillRect(0,0,1080,1350);ctx.fillStyle='#c9a76a';ctx.font='700 34px Arial';ctx.fillText('E-MANUEL HOMES & INVESTMENTS',70,250);ctx.fillStyle='#fff';ctx.font='600 76px Georgia';ctx.fillText('YOUR NEXT PROPERTY',70,520);ctx.fillText('COULD BE HERE.',70,620);ctx.fillStyle='#cbd4df';ctx.font='34px Arial';ctx.fillText('Explore more listings for sale and rent.',70,740);ctx.fillStyle='#e4c58d';ctx.font='700 36px Arial';ctx.fillText('SEE MORE PROPERTIES  ↗',70,900);ctx.fillStyle='#fff';ctx.font='30px Arial';ctx.fillText('WhatsApp: 07034697639'.replace('07034697639','07032764883'),70,1120);ctx.font='23px Arial';ctx.fillText(location.host,70,1200);const blob=await new Promise(resolve=>cta.toBlob(resolve,'image/png'));if(blob){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='emanuel-see-more-properties.png';a.click();URL.revokeObjectURL(url);}
  $('marketingMessage').textContent='Advert images downloaded. Upload them as a carousel on Instagram, Facebook or TikTok.';
};
$('shareWhatsApp').onclick=()=>{const text=$('marketingCaption').value.trim();window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener');};
$('shareFacebook').onclick=()=>{const url=publicListingsUrl();window.open('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url),'_blank','noopener');};

loadProperties();
