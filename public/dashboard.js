import {
  action, api, button, category, check, closeDialog, date, esc, findAction, form, go, input, main,
  mapView, money, photo, promptForm, reasonField, refreshSession, roleLabel, select, state, stateLabel, textarea, toast
} from './app.js';

const admins = [['attention','Attention'],['listings','Listings'],['people','Users & access'],['transactions','Transactions'],['coverage','Coverage'],['settings','Settings'],['catalog','Catalog & content'],['audit','Audit history']];
admins.push(['migrations','Database updates']);
const businessSections = [['portfolio','Listings'],['reservations','Reservations'],['business-payments','Payments'],['team','Team']];
let selectedBusiness;
let filters = {};
let peopleFilters = {};
let focusPeople = false;
let operationsFilters = {};
let focusOperations = '';
const verificationOptions = [['','Any verification status'],['1','Verified'],['0','Not verified']];
const filterForm = (id,fields,label) => '<form class="form" id="' + id + '" data-admin-filter><div class="form-grid">' +
  fields + '</div><div><button class="primary">' + label + '</button></div></form>';
const panel = (id,title,body) => '<section class="panel stack" id="' + id + '"><h2>' + esc(title) + '</h2>' + body + '</section>';
const status = value => '<span class="badge ' + (['pending','review','changes'].includes(value) ? 'amber' : '') + '">' + esc(stateLabel(value)) + '</span>';
const empty = message => '<p class="muted">' + esc(message) + '</p>';
const table = (headers,rows) => '<div class="data-table"><table><thead><tr>' + headers.map(label => '<th scope="col">' + esc(label) + '</th>').join('') +
  '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(cell => '<td>' + cell + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
function dashboard(title,sections,body) {
  return '<div class="dashboard"><nav class="dash-side" aria-label="' + esc(title) + ' navigation"><strong>' + esc(title) + '</strong><a href="#explore">← Explore</a>' +
    sections.map(([id,label]) => '<a href="#section-' + id + '" data-section="' + id + '">' + esc(label) + '</a>').join('') +
    '</nav><div class="stack dash-content"><header class="page-banner"><h1>' + esc(title) + '</h1></header>' + body + '</div></div>';
}
function bindSections() {
  for (const link of main.querySelectorAll('[data-section]')) {
    link.onclick = event => {
      event.preventDefault();
      const section = document.getElementById(link.dataset.section);
      if (!section) return;
      section.tabIndex = -1;
      section.focus({preventScroll:true});
      section.scrollIntoView({block:'start'});
    };
  }
}
function formResult() { return '<p class="form-error" role="alert"></p>'; }

function listingFields(place) {
  const location = place || state.area;
  const url = /^https:\/\//i.test(place?.photo || '') ? place.photo : '';
  return '<h3 class="section-title">1. Listing details</h3><div class="form-grid">' +
    input('Listing name','name','text',place?.name,'required') +
    select('Category','category',state.session.categories.map(item => [item[0],item[2]]),place?.category || 'cafe') +
    input('City','city','text',place?.city || state.area.name,'required') +
    input('Street or neighborhood','address','text',place?.address,'required') + '</div>' +
    textarea('Description','description',place?.description) +
    '<h3 class="section-title">2. Map pin & photos</h3><div class="form-grid">' +
    input('Latitude','lat','number',location.lat,'step="any" required min="-90" max="90"') +
    input('Longitude','lon','number',location.lon,'step="any" required min="-180" max="180"') + '</div><div class="listing-map"></div>' +
    input('Photo URL','photo','url',url) +
    (place?.photo && !url ? '<input type="hidden" name="existingPhoto" value="' + photo(place.photo) + '">' : '') +
    '<h3 class="section-title">3. Visiting details</h3><div class="form-grid">' +
    input('Price from (NPR)','price','number',place?.price ?? 0,'min="0" step="1" required') +
    input('Opens','opens','time',place?.opens) + input('Closes','closes','time',place?.closes) +
    input('Phone','phone','tel',place?.phone) + input('Website','website','url',place?.website) + '</div>' +
    input('Amenities','amenities','text',place?.amenities) + input('Current offer','offer','text',place?.offer) +
    check('This listing accepts bookings','bookable',!!place?.bookable);
}
function showPin(node) {
  const formNode = node.querySelector('form');
  const host = node.querySelector('.listing-map');
  const update = () => {
    const { lat,lon } = formNode.elements;
    return { lat:Number(lat.value),lon:Number(lon.value) };
  };
  const draw = () => mapView(host,{ ...update(),label:'Listing pin' },[],{small:true,onPick:(lat,lon) => {
    formNode.elements.lat.value = lat.toFixed(5);
    formNode.elements.lon.value = lon.toFixed(5);
    formNode.dispatchEvent(new Event('input',{bubbles:true}));
  }});
  formNode.elements.lat.addEventListener('change',draw);
  formNode.elements.lon.addEventListener('change',draw);
  draw();
}
async function businessEditor(place,business) {
  let draftId = place?.id;
  let timer;
  let saves = Promise.resolve();
  const node = globalThis.document.querySelector('#modal');
  promptForm(place ? 'Edit listing draft' : 'Create a listing',listingFields(place) +
    '<p class="fine" id="draft-status" role="status">Drafts autosave after the required fields are complete.</p>','Save draft',async data => {
    clearTimeout(timer);
    await save(data);
    go('business');
    toast('Draft saved.');
  });
  const draft = node.querySelector('form');
  const message = draft.querySelector('#draft-status');
  function save(data) {
    const write = saves.catch(() => {}).then(async () => {
      const payload = { ...data, photo:data.photo || data.existingPhoto || '', bookable:data.bookable === 'on' };
      const result = draftId ?
        await api('/business/place/' + draftId,payload,'PUT') : await api('/business/' + business + '/place',payload);
      draftId = result.id;
      message.textContent = result.duplicate ? 'Draft saved. A nearby listing has the same name.' : 'Draft saved.';
    });
    saves = write;
    return write;
  }
  draft.addEventListener('input',() => {
    clearTimeout(timer);
    if (!draft.checkValidity()) return;
    message.textContent = 'Saving draft…';
    timer = setTimeout(() => {
      void save(Object.fromEntries(new FormData(draft))).catch(error => { message.textContent = error.message; });
    },650);
  });
  node.addEventListener('close',async () => {
    if (timer) {
      clearTimeout(timer);
      if (draft.checkValidity() && message.textContent === 'Saving draft…') {
        try { await save(Object.fromEntries(new FormData(draft))); } catch (error) { toast(error.message); }
      }
    }
    if (location.hash === '#business') go('business');
  },{once:true});
  showPin(node);
}
function preview(place) {
  const node = globalThis.document.querySelector('#modal');
  promptForm('Listing preview','<img class="detail-photo" alt="" src="' + photo(place.photo) + '"><h3>' + esc(place.name) + '</h3><p>' +
    esc(category(place.category) + ' · ' + place.address + ', ' + place.city) + '</p><p>' + esc(place.description) +
    '</p><p>' + (place.price ? money(place.price) : 'Free / price varies') + '</p><div id="preview-map"></div>','Done',() => {});
  mapView(node.querySelector('#preview-map'),place,[],{small:true});
}
function listingCard(place) {
  return '<article class="dash-card"><div class="row"><h3>' + esc(place.name) + '</h3>' + status(place.state) +
    '</div><p class="fine">' + esc(category(place.category) + ' · ' + place.city) + (place.reason ? ' · ' + esc(place.reason) : '') +
    '</p><div class="actions">' + button('Preview','preview-' + place.id) +
    (['draft','changes'].includes(place.state) ? button('Edit draft','edit-' + place.id) + button('Submit for review','submit-' + place.id,'primary') : '') +
    (place.state === 'published' ? button('Start edit draft','revise-' + place.id) + '<a class="outline" href="#place/' + place.id + '">View public listing</a>' : '') +
    (place.bookable ? button('Add availability','slot-' + place.id) : '') + '</div>' +
    '<details><summary>Listing performance</summary><div class="metrics">' +
    [['view','Views'],['save','Saves'],['directions','Directions'],['contact','Contacts'],['booking','Bookings']].map(([key,label]) =>
      '<div class="metric"><span>' + label + '</span><strong>' + (place.analytics.find(item => item.kind === key)?.total || 0) + '</strong></div>').join('') +
    '<div class="metric"><span>Rating</span><strong>' + (place.review_count ? place.rating.toFixed(1) + ' ★' : 'New') + '</strong></div></div>' +
    (place.ratingTrend.length ? table(['Month','Average rating','Reviews'],place.ratingTrend.map(item => [esc(item.month),item.average.toFixed(1),item.total])) : '') +
    '</details>' +
    '<details><summary>Reviews · ' + place.reviews.length + '</summary>' + (place.reviews.length ? place.reviews.map(review =>
      '<div class="review"><p><strong>' + esc(review.name) + '</strong> · ' + review.stars + ' ★ · ' + esc(date(review.created)) + '</p><p>' + esc(review.body) +
      '</p>' + (review.reply ? '<p class="reply">' + esc(review.reply) + '</p>' : '') +
      '<div class="actions">' + button(review.reply ? 'Edit reply' : 'Reply publicly','reply-' + review.id) + button('Flag abuse','flag-' + review.id,'ghost') + '</div></div>').join('') :
      empty('There are no posted reviews yet.')) + '</details>' +
    (place.bookable ? '<details><summary>Upcoming availability</summary>' +
      (place.slots.length ? table(['Time in Nepal','Capacity','Remaining'],place.slots.map(slot => [esc(date(slot.starts)),slot.capacity,slot.remaining])) : empty('No upcoming slots.')) +
      '</details>' : '') +
    '</article>';
}
function reservationsSection(places) {
  const bookings = places.flatMap(place => place.bookings.map(booking => ({...booking,listing:place.name})))
    .sort((first,second) => first.starts.localeCompare(second.starts));
  const now = new Date().toISOString();
  const upcoming = bookings.filter(item => item.state === 'confirmed' && item.starts > now).length;
  const ready = bookings.filter(item => item.state === 'confirmed' && item.starts <= now).length;
  return '<div class="metrics">' + [['Upcoming confirmed',upcoming],['Ready to complete',ready]].map(([label,count]) =>
    '<div class="metric"><span>' + label + '</span><strong>' + count + '</strong></div>').join('') + '</div>' +
    (bookings.length ? table(['Listing','Guest','Time in Nepal','Status','Actions'],bookings.map(item => [
      esc(item.listing),esc(item.name),esc(date(item.starts)),status(item.state),
      item.state === 'confirmed' ? '<div class="actions">' +
        (item.starts <= now ? button('Complete','complete-' + item.id) : '') + button('Cancel','cancel-' + item.id) + '</div>' : ''
    ])) : empty('No reservations for the listings you manage.'));
}
export async function businessPage(current) {
  const businesses = await api('/business');
  if (!current()) return;
  const business = businesses.find(item => item.id === selectedBusiness) || businesses[0];
  if (!business) {
    main.innerHTML = dashboard('Business Dashboard',[],'<section class="panel stack"><p>No business workspace is available for your account.</p><div><a class="outline" href="#profile">Open profile</a></div></section>');
    return;
  }
  main.innerHTML = dashboard('Business Dashboard',businessSections,
    '<section class="panel stack"><h2>' + esc(business.name) + '</h2><p class="muted">Manage listings, reservations, reviews, and your business team.</p>' +
    (businesses.length > 1 ? '<form class="form">' + select('Switch business','business',businesses.map(item => [item.id,item.name]),business.id) + '</form>' : '') + '</section>' +
    panel('portfolio','Listings',(business.place_id ? '' : '<div>' + button('Create a draft listing','create-listing','primary') + '</div>') +
      (business.places.length ? business.places.map(listingCard).join('') : empty('Create a draft or claim an eligible listing from Explore.'))) +
    panel('reservations','Reservations',reservationsSection(business.places)) +
    panel('business-payments','Subscription and promotion',
      (state.session.sandbox && business.role === 'owner' ? '<div class="actions">' + button('Test subscription payment','subscription') +
        button('Test promotion payment','promotion') + '</div><p class="fine">Sandbox payment records only. No live subscription or promotion is activated.</p>' : '') +
      (business.payments.length ? table(['Record','Product','Amount','Sandbox fee','Status','Date'],business.payments.map(item =>
        ['#' + item.id,esc(item.kind),money(item.amount),money(item.platform_fee),status(item.state),esc(date(item.created))])) : empty('No transactions.'))) +
    panel('team','Business team',business.team.map(member => '<div class="dash-card"><strong>' + esc(member.name) + '</strong><p>' + esc(member.email) + ' · ' + esc(member.role) +
      (member.listing ? ' · ' + esc(member.listing) : '') + '</p>' +
      (business.role === 'owner' && member.role === 'staff' ? button('Remove access','remove-' + member.id,'ghost') : '') + '</div>').join('') +
      (business.role === 'owner' ? '<div>' + button('Add existing account','invite-staff') + '</div>' : '')));
  bindSections();
  const switcher = main.querySelector('[name=business]');
  if (switcher) switcher.onchange = () => { selectedBusiness = Number(switcher.value); go('business'); };
  action(findAction(main,'create-listing'),() => businessEditor(null,business.id));
  for (const place of business.places) {
    action(findAction(main,'preview-' + place.id),() => preview(place));
    action(findAction(main,'edit-' + place.id),() => businessEditor(place,business.id));
    action(findAction(main,'submit-' + place.id),async () => {
      await api('/business/place/' + place.id + '/submit',{});
      go('business');
      toast('Listing sent for review.');
    });
    action(findAction(main,'revise-' + place.id),() => promptForm('Open a draft',
      '<p>The existing listing will pause in Explore until the revised draft is approved.</p>','Open draft',async () => {
        await api('/business/place/' + place.id + '/edit',{});
        go('business');
      }));
    action(findAction(main,'slot-' + place.id),() => promptForm('Add availability',
      input('Start time in Nepal','starts','datetime-local','','required') + input('Capacity','capacity','number',1,'min="1" max="500" required'),
      'Save availability',async data => {
        await api('/business/place/' + place.id + '/slot',{...data,starts:data.starts + ':00+05:45'});
        go('business');
      }));
    for (const review of place.reviews) {
      action(findAction(main,'reply-' + review.id),() => promptForm('Public owner reply',textarea('Reply','reason',review.reply,true),'Publish reply',async data => {
        await api('/business/review/' + review.id + '/reply',data);
        go('business');
      }));
      action(findAction(main,'flag-' + review.id),() => promptForm('Flag review abuse',reasonField(),'Send report',async data => {
        await api('/report',{ kind:'review-report',target:review.id,reason:data.reason });
        toast('Report sent.');
      }));
    }
    for (const booking of place.bookings) for (const [key,bookingState] of [['complete','completed'],['cancel','canceled']]) {
      action(findAction(main,key + '-' + booking.id),() => promptForm(key === 'complete' ? 'Complete reservation' : 'Cancel reservation',
        '<p>Confirm the reservation status for ' + esc(booking.name) + '.</p>','Confirm',async () => {
          await api('/bookings/' + booking.id + '/status',{ state:bookingState });
          go('business');
        }));
    }
  }
  for (const plan of ['subscription','promotion']) action(findAction(main,plan),async () => {
    const payment = await api('/business/' + business.id + '/payment',{plan});
    go('payment/' + payment.id);
  });
  action(findAction(main,'invite-staff'),() => promptForm('Give an existing account staff access',input('Staff email','email','email','','required') +
    select('Listing access','place',[['','All business listings'],...business.places.map(place => [place.id,place.name])]),
    'Add staff member',async data => { await api('/business/' + business.id + '/staff',data); go('business'); }));
  for (const member of business.team) action(findAction(main,'remove-' + member.id),() => promptForm('Remove staff access',
    '<p>' + esc(member.name) + ' will lose access to this business.</p>','Remove staff access',async () => {
      await api('/business/' + business.id + '/staff',{email:member.email,remove:true});
      go('business');
    }));
}
function signCode() {
  return input('Authenticator code','code','text','','required maxlength="6" inputmode="numeric"');
}
function csv(rows) {
  const fields = ['id','kind','amount','currency','discount','platform_fee','state','provider','created'];
  const content = [fields.join(','),...rows.map(item => fields.map(key => '"' + String(item[key] ?? '').replaceAll('"','""') + '"').join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'roamly-transactions.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}
function queueName(kind) {
  return ({ listing:'Listing approvals',claim:'Ownership claims',business:'Business applications','review-report':'Reported reviews','review-appeal':'Review appeals',
    'listing-report':'Reported listings',support:'Support cases',refund:'Refund requests' })[kind] || kind;
}
function queueSection(items) {
  const pending = items.filter(item => item.state === 'pending');
  const groups = [...new Set(pending.map(item => item.kind))];
  const rows = items.map(item => '<article class="dash-card" data-case-kind="' + esc(item.kind) + '" data-case-state="' + esc(item.state) +
    '"><div class="row"><strong>' + esc(queueName(item.kind)) + ' #' + item.id + '</strong>' +
    status(item.state) + '</div><p class="fine">' + esc((item.actor || 'Account') + ' · ' + date(item.created)) +
    (item.target ? ' · record ' + item.target : '') + '</p><p>' + esc(item.detail) + '</p>' +
    (item.reason ? '<p class="muted">' + esc(item.reason) + '</p>' : '') +
    (item.state === 'pending' ? '<div class="actions">' + button('View evidence','evidence-' + item.id) +
      button(item.kind === 'refund' ? 'Review request' : 'Decide','decide-' + item.id,'primary') + '</div>' : '') + '</article>');
  return '<div class="metrics">' + groups.map(kind => '<div class="metric"><span>' + esc(queueName(kind)) +
    '</span><strong>' + pending.filter(item => item.kind === kind).length + '</strong></div>').join('') + '</div>' +
    (rows.length ? '<div class="form-grid">' +
      select('Case type','caseKind',[['','All case types'],
        ...Array.from(new Set(items.map(item => item.kind)),kind => [kind,queueName(kind)])]) +
      select('Case status','caseStatus',[['','All statuses'],['pending','Pending'],['resolved','Decided']]) +
      '</div><p class="fine" id="case-count" role="status"></p>' + rows.join('') : empty('No queued records.'));
}
function adminListings(data) {
  return '<form class="form filter-panel"><div class="form-grid">' + input('Place name or ID','q','search',filters.q) + input('City','city','text',filters.city) +
    select('Category','category',[['','All categories'],...state.session.categories.map(item => [item[0],item[1]])],filters.category) +
    input('Updated since','since','date',filters.since) +
    select('Listing state','listingState',[['','All states'],['draft','Draft'],['review','In review'],
      ['published','Published'],['changes','Changes requested'],['suspended','Suspended'],['archived','Archived']],filters.listingState) +
    select('Listing verification','listingVerified',verificationOptions,filters.listingVerified) +
    '</div><div class="actions"><button class="primary">Apply filters</button>' +
    (data.role === 'admin' ? button('Create listing','admin-create') : '') + '</div></form>' +
    (data.listings.length ? table(['Listing','City','Category','State','Actions'],data.listings.map(place => [
      esc(place.name) + (place.sponsored ? ' · Sponsored' : '') + (place.verified_at ? ' &middot; Verified place' : ''),esc(place.city),esc(category(place.category)),status(place.state),
      button('Inspect','inspect-' + place.id) +
      (place.state === 'published' && !place.demo && !place.district_guide ?
        button(place.verified_at ? 'Revoke verification' : 'Verify place','verify-place-' + place.id) : '') +
      (data.role === 'admin' ? button('Edit details','details-' + place.id) +
        button('Status','state-' + place.id) + (place.state !== 'archived' ? button('Merge duplicate','merge-' + place.id) : '') : '')
    ])) : empty('No listings match.'));
}
export async function adminPage(current) {
  const query = new URLSearchParams({...filters,...peopleFilters,...operationsFilters});
  const data = await api('/admin?' + query);
  if (!current()) return;
  const full = data.role === 'admin';
  const showListings = full || data.role === 'moderator';
  const showTransactions = full || data.role === 'finance';
  const sections = admins.filter(([key]) => full || key === 'attention' ||
    (key === 'listings' && showListings) || (key === 'transactions' && showTransactions));
  const metrics = data.metrics;
  main.innerHTML = dashboard('Command Center',sections,
    (full ? '<div class="metrics">' + [['Active accounts',metrics.users],['Published places',metrics.places],['Confirmed bookings',metrics.bookings],
      ['Sandbox payment volume',money(metrics.sandboxVolume)],['Sandbox fees',money(metrics.sandboxFees)],['Cities covered',metrics.cities]].map(([label,value]) =>
      '<div class="metric"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>').join('') + '</div>' : '') +
    panel('attention','Needs attention',(data.failedPayments ? '<p class="badge amber">' + data.failedPayments + ' failed payments · see Transactions</p>' : '') +
      filterForm('case-lookup',input('Case ID','caseId','search',operationsFilters.caseId),'Find case') + queueSection(data.queue)) +
    (showListings ? panel('listings','Listings & ownership',adminListings(data)) : '') +
    (full ? panel('people','Users & access','<form class="form" id="people-filters"><div class="form-grid">' +
      input('Name, email, or account ID','accountQuery','search',peopleFilters.accountQuery) +
      select('Account status','accountStatus',[['','All statuses'],['active','Active'],['suspended','Suspended']],peopleFilters.accountStatus) +
      select('Platform role','accountRole',[['','All roles'],...['admin','traveler','moderator','support','finance'].map(role =>
        [role,roleLabel(role)])],peopleFilters.accountRole) +
      select('Account verification','accountVerified',verificationOptions,peopleFilters.accountVerified) +
      '</div><div><button class="primary">Find accounts</button></div></form>' +
      '<p class="fine" role="status">' + (data.users.length === 200 ? 'Showing up to 200 newest matches. Narrow your search for older matches.' :
        data.users.length + ' matching accounts') + '</p>' +
      '<div id="people-rows">' + data.users.map(user => '<div class="dash-card"><strong>' + esc(user.name) +
      '</strong><p>' + esc(user.email + ' · #' + user.id + ' · ' + roleLabel(user.role) + ' · ' + user.status) +
      (user.verified_at ? ' &middot; Verified account' : '') + '</p><div class="actions">' +
      button('Inspect account','account-' + user.id) + (user.role !== 'admin' ? button('Change access','user-' + user.id) : '') +
      (user.role !== 'admin' && (user.status === 'active' || user.verified_at) ?
        button(user.verified_at ? 'Revoke verification' : 'Verify account','verify-user-' + user.id) : '') + '</div></div>').join('') + '</div>') : '') +
    (showTransactions ? panel('transactions','Transactions',
      filterForm('payment-filters',input('Transaction ID','paymentId','search',operationsFilters.paymentId) +
        select('Payment state','paymentState',[['','All states'],['pending','Pending'],['succeeded','Succeeded'],['failed','Failed'],['refunded','Refunded']],operationsFilters.paymentState) +
        select('Payment flow','paymentKind',[['','All flows'],['booking','Booking'],['subscription','Subscription'],['promotion','Promotion']],operationsFilters.paymentKind),
        'Find transactions') + '<div>' + button('Export shown transactions','export') + '</div>' +
      (data.transactions.length ? table(['ID','Flow','Amount','Discount','Sandbox fee','State','Provider','Date','Actions'],data.transactions.map(payment => [
        payment.id,esc(payment.kind),money(payment.amount),money(payment.discount),money(payment.platform_fee),status(payment.state),esc(payment.provider),esc(date(payment.created)),
        full && payment.state === 'succeeded' ? button('Refund','refund-' + payment.id) : ''
      ])) : empty('No transactions.'))) : '') +
    (full ? panel('coverage','Coverage analytics','<p class="fine">Search terms reflect the active area selected by travelers.</p>' +
      (data.coverage.length ? table(['Area','Search or category','Searches','Zero-result searches'],data.coverage.map(item =>
        [esc(item.city),esc(item.query || 'All'),item.searches,item.zero_results])) : empty('No searches recorded yet.'))) +
      panel('settings','Discovery & sandbox settings','<form class="form" id="platform-settings"><div class="form-grid">' +
        input('Default radius (km)','radius','number',data.settings.radius,'min="1" max="50" required') +
        input('Review prior weight','priorCount','number',data.settings.priorCount,'min="1" max="100" required') + '</div>' +
        input('Traveler announcement','announcement','text',data.settings.announcement) +
        check('Allow sandbox checkout when the server enables it','sandbox',data.settings.sandbox === '1') +
        '<div class="form-grid">' + input('Sandbox subscription (NPR)','subscriptionPrice','number',data.settings.subscriptionPrice,'min="0" max="100000" required') +
        input('Sandbox promotion (NPR)','promotionPrice','number',data.settings.promotionPrice,'min="0" max="100000" required') +
        input('Booking commission (%)','commissionPercent','number',data.settings.commissionPercent,'min="0" max="100" required') +
        input('Booking coupon code','couponCode','text',data.settings.couponCode,'maxlength="32"') +
        input('Coupon discount (%)','couponPercent','number',data.settings.couponPercent,'min="0" max="100" required') +
        '</div>' + reasonField() + formResult() +
        '<div class="actions"><button class="primary">Save settings</button>' + button('Preview a neighborhood','preview-discovery') + '</div></form>') +
      panel('catalog','Catalog & content','<form class="form" id="catalog-settings"><details><summary>Manage categories and areas</summary><div class="stack">' +
        '<p class="fine">Category rows contain a key, short label, full label, and icon key. Area objects contain a name, label, latitude and longitude.</p>' +
        textarea('Categories (JSON)','categories',JSON.stringify(JSON.parse(data.settings.categories),null,1),true) +
        textarea('Additional areas (JSON)','areas',JSON.stringify(JSON.parse(data.settings.areas),null,1),true) + '</div></details>' +
        input('Featured collection title','featuredName','text',data.settings.featuredName) +
        select('Featured collection category','featuredCategory',[['','None'],...state.session.categories.map(item => [item[0],item[1]])],data.settings.featuredCategory) +
        textarea('Location onboarding','onboarding',data.settings.onboarding) + textarea('Help content','help',data.settings.help) +
        textarea('Business approval notification','businessApprovalMessage',data.settings.businessApprovalMessage) +
        reasonField() + formResult() + '<div><button class="primary">Save catalog and content</button></div></form>') +
      panel('audit','Audit history',filterForm('audit-filters',
        input('Actor, action, record, or reason','auditQuery','search',operationsFilters.auditQuery) +
        input('Recorded since','auditSince','date',operationsFilters.auditSince),'Find audit events') +
        (data.audit.length ? data.audit.map(item => '<div class="dash-card"><strong>' + esc(item.action) + ' · ' + esc(item.target) +
        '</strong><p>' + esc(item.reason) + '</p><p class="fine">' + esc(item.email + ' · ' + date(item.created)) + '</p></div>').join('') :
        empty('No matching audit events.'))) +
      panel('migrations','Database updates','<details><summary>' + data.migrations.length + ' applied migrations</summary><ul>' +
        data.migrations.map(name => '<li>' + esc(name) + '</li>').join('') + '</ul></details>') : ''));
  bindSections();
  const caseKind = main.querySelector('[name=caseKind]');
  const caseStatus = main.querySelector('[name=caseStatus]');
  if (caseKind && caseStatus) {
    const rows = [...main.querySelectorAll('[data-case-kind]')];
    function filterCases() {
      let visible = 0;
      for (const row of rows) {
        const group = row.dataset.caseState === 'pending' ? 'pending' : 'resolved';
        row.hidden = Boolean((caseKind.value && caseKind.value !== row.dataset.caseKind) ||
          (caseStatus.value && caseStatus.value !== group));
        if (!row.hidden) visible++;
      }
      main.querySelector('#case-count').textContent = visible === 1 ? '1 case shown' : visible + ' cases shown';
    }
    caseKind.onchange = caseStatus.onchange = filterCases;
    filterCases();
  }
  for (const node of main.querySelectorAll('[data-admin-filter]')) {
    if (focusOperations === node.id) node.querySelector('input')?.focus();
    form(node,values => { operationsFilters = {...operationsFilters,...values}; focusOperations = node.id; go('admin'); });
  }
  focusOperations = '';
  const peopleForm = main.querySelector('#people-filters');
  if (focusPeople) {
    focusPeople = false;
    peopleForm?.elements.accountQuery.focus();
  }
  form(peopleForm,values => { peopleFilters = values; focusPeople = true; go('admin'); });
  form(main.querySelector('.filter-panel'),values => { filters = values; go('admin'); });
  for (const item of data.queue) {
    action(findAction(main,'evidence-' + item.id),async () => {
      const evidence = await api('/admin/queue/' + item.id + '/evidence');
      promptForm('Moderation evidence',Object.entries(evidence).map(([key,value]) =>
        '<p><strong>' + esc(key) + '</strong> ' + esc(value) + '</p>').join(''),'Done',() => {});
    });
    action(findAction(main,'decide-' + item.id),() => {
      const decisions = item.kind === 'refund' ? [['dismissed','Dismiss request']] :
        [['approved',item.kind.endsWith('report') ? 'Uphold report' : item.kind === 'support' ? 'Resolve' : 'Approve'],
          ...(item.kind === 'listing' ? [['changes','Request changes']] : []),['rejected','Reject or dismiss']];
      promptForm(queueName(item.kind),select('Decision','decision',decisions) + reasonField(),'Record decision',async values => {
        await api('/admin/queue/' + item.id,values);
        go('admin');
        toast('Decision recorded.');
      });
    });
  }
  for (const place of data.listings) {
    action(findAction(main,'inspect-' + place.id),() => preview(place));
    const verification = place.verified_at ? 'Revoke verification' : 'Verify place';
    action(findAction(main,'verify-place-' + place.id),() => promptForm(verification,
      '<p>' + esc(place.name) + '</p>' + reasonField(),verification,async values => {
        await api('/admin/listings/' + place.id + '/verification',{ ...values,verified:!place.verified_at });
        go('admin');
      }));
    action(findAction(main,'state-' + place.id),() => promptForm('Listing status',
      select('State','state',[['published','Published'],['changes','Changes requested'],['suspended','Suspended'],['archived','Archived']],place.state) +
      check('Sponsored placement','sponsored',!!place.sponsored) + reasonField(),'Update listing',async values => {
        await api('/admin/listings/' + place.id,{ ...values,sponsored:values.sponsored === 'on' });
        go('admin');
      }));
    action(findAction(main,'details-' + place.id),() => {
      promptForm('Edit listing details',listingFields(place) + reasonField(),'Save details',async values => {
        await api('/admin/listings/' + place.id,{ ...values,photo:values.photo || values.existingPhoto || '',bookable:values.bookable === 'on' },'PUT');
        go('admin');
      });
      showPin(document.querySelector('#modal'));
    });
    action(findAction(main,'merge-' + place.id),() => promptForm('Merge duplicate listing',
      '<p>' + esc(place.name) + ' will be archived and its public link will point to the destination.</p>' +
      input('Published destination listing ID','destination','number','','min="1" required') + reasonField(),'Merge listing',async values => {
        await api('/admin/listings/' + place.id + '/merge',values);
        go('admin');
      }));
  }
  action(findAction(main,'admin-create'),() => {
    promptForm('Create a published listing',listingFields() + reasonField(),'Create listing',async values => {
      await api('/admin/listings',{ ...values,bookable:values.bookable === 'on' });
      go('admin');
    });
    showPin(document.querySelector('#modal'));
  });
  for (const user of data.users) {
    const verification = user.verified_at ? 'Revoke verification' : 'Verify account';
    action(findAction(main,'verify-user-' + user.id),() => promptForm(verification,
      '<p>' + esc(user.email) + '</p>' + reasonField() + signCode(),verification,async values => {
        await api('/admin/users/' + user.id + '/verification',{ ...values,verified:!user.verified_at });
        go('admin');
      }));
    action(findAction(main,'account-' + user.id),() => promptForm('Audited support view',reasonField(),'Inspect visible account details',async values => {
      const result = await api('/admin/users/' + user.id + '/inspect',values);
      setTimeout(() => promptForm('Account details','<p>' + esc(result.account.name + ' · ' + result.account.email + ' · ' + result.account.status) +
        '</p><p>' + esc(result.memberships.map(item => item.name + ' (' + item.role + ')').join(', ') || 'No business memberships.') +
        '</p><p>' + esc(result.requests.length + ' recent requests') + '</p>','Done',() => {}),0);
    }));
    action(findAction(main,'user-' + user.id),() => promptForm('Change account access',
      select('Platform role','role',[['traveler','Traveler'],['moderator','Place Admin'],['support','Support'],['finance','Finance']],user.role) +
      select('Status','status',[['active','Active'],['suspended','Suspended']],user.status) + reasonField() + signCode(),'Confirm access change',async values => {
        await api('/admin/users/' + user.id,values);
        go('admin');
      }));
  }
  action(findAction(main,'export'),() => csv(data.transactions));
  for (const payment of data.transactions) action(findAction(main,'refund-' + payment.id),() => promptForm('Refund sandbox payment',
    '<p>Refund ' + money(payment.amount) + ' for transaction #' + payment.id + '.</p>' + reasonField() + signCode(),'Confirm refund',async values => {
      await api('/admin/refund/' + payment.id,values);
      go('admin');
    }));
  form(main.querySelector('#platform-settings'),async values => {
    await api('/admin/settings',{...values,sandbox:values.sandbox === 'on'});
    await refreshSession();
    go('admin'); toast('Settings saved.');
  });
  form(main.querySelector('#catalog-settings'),async values => {
    await api('/admin/catalog',values);
    await refreshSession();
    go('admin'); toast('Catalog saved.');
  });
  action(findAction(main,'preview-discovery'),() => promptForm('Preview a neighborhood',
    select('Area','area',state.session.areas.map((area,index) => [index,area.name])) +
    select('Category','category',[['','All categories'],...state.session.categories.map(item => [item[0],item[1]])]),
    'Preview published discovery',async values => {
      const area = state.session.areas[Number(values.area)];
      const settings = main.querySelector('#platform-settings').elements;
      const options = new URLSearchParams({lat:area.lat,lon:area.lon,category:values.category,radius:settings.radius.value,
        prior:settings.priorCount.value,area:area.name,preview:'1'});
      const result = await api('/discover?' + options);
      setTimeout(() => promptForm('Organic Top 5 · ' + area.name,result.top.length ?
        '<ol>' + result.top.map(place => '<li>' + esc(place.name) + ' · ' + place.km.toFixed(1) + ' km</li>').join('') + '</ol>' :
        empty('No eligible places in this area.'),'Done',() => {}),0);
    }));
}
