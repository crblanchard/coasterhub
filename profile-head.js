/* The profile header: picture, name, bio, follows, the three numbers, the buttons, Share,
   Account and the report menu. ONE header for Overview and Credits (Carter, 2026-12-26:
   "just keep the same as this -- no reason to have it changing within subpages on the
   profile"). Lived in profile.html until then.

   Include it where the header goes, after nothing else: it writes the markup in place, so
   the header is in the page before app.js runs. Then, once the rider has loaded:
     CHHead.fill(s, {page:'count', onMe:function(acct, mine){}, onOrder:function(ids){}})
   with s from CoasterHub.loadUser(). Needs profile-edit.js. Its look is at the end of style.css. */
(function(){
// A credits page with nobody in the address has no rider to head it.
if(!/^\/(user\/|profile)/.test(location.pathname)) return;
// On Credits your second button is Add credits, not Rankings: held back until fill() knows whose page it is.
var CREDITS=/\/credits\/?$/.test(location.pathname);
document.currentScript.insertAdjacentHTML('afterend', '<section class="hero" style="--hero-t:28px;--hero-b:24px"><div class="container"><div class="herotop" id="herotop"><div><span class="badge" id="hero_badge">Profile</span><div id="profilehead" style="display:none"></div></div><div class="herocount" id="herocount"><div class="statrow"><h1 id="hero_h" style="max-width:20ch" data-loading>Loading&hellip;</h1><div class="profedit ownslot" id="ownslot"></div></div><div class="heroacts" id="hero_acts"><a class="btn own" href="/log" hidden>Log a day</a><button class="btn" id="hero_follow" type="button" hidden>Follow</button><a class="btn alt" data-nav="rankings" id="hero_rank" href="/rankings"'+(CREDITS?' hidden':'')+'>Update your rankings</a></div></div></div></div></section>');
var nf=function(n){ return n==null?'—':n.toLocaleString(); };
var esc=function(t){ return String(t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };

// Redraws the follow state once it is known, so a Compare button made later
// still gets the right weight.
var FOLLOWS_DRAWN=null, FOLLOWS_LOUD=0;
function mountFollows(host, slug){
  if(!slug) return;
  var btn=document.getElementById('hero_follow');
  var line=document.createElement('p'); line.className='followline'; line.hidden=true;
  var list=document.createElement('div'); list.className='followlist'; list.hidden=true;
  // A long list shows 16 and a "See all N" button (Carter, 2026-12-16: "show
  // 20 so it's one full screen then after that show 16 and a button").
  var more=document.createElement('button'); more.type='button'; more.className='btn ghost fmore'; more.style.display='none';
  more.style.margin='0 0 16px';
  // Right after the bio, which is the sentence this line continues. Falls back
  // to the end of the card if the bio is ever not drawn.
  var bio=host.querySelector('[data-el="bio"]');
  if(bio && bio.parentNode){
    bio.parentNode.insertBefore(line, bio.nextSibling);
    line.parentNode.insertBefore(list, line.nextSibling);
  } else { host.appendChild(line); host.appendChild(list); }
  list.parentNode.insertBefore(more, list.nextSibling);

  var D=null, OPEN=null, busy=false, ALL={};
  more.onclick=function(){ ALL[OPEN]=1; drawList(); };

  var esc=function(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };

  function people(rows, empty){
    if(!rows.length) return '<div class="none">'+empty+'</div>';
    return rows.map(function(u){
      var av=u.avatar
        ? ' style="background-image:url(&quot;/avatars/'+esc(u.avatar)+'&quot;)"'
        : ' style="'+CoasterHub.tint(u.slug)+'"';
      var initial=u.avatar ? '' : esc(String(u.name||u.slug||'?').trim().charAt(0).toUpperCase());
      return '<div class="fr"><span class="fav"'+av+'>'+initial+'</span><span class="fwho">'
        +'<a href="/user/'+encodeURIComponent(u.slug)+'">'+esc(u.name||u.slug)+'</a>'
        +'<span class="u">@'+esc(u.slug)+'</span></span></div>';
    }).join('');
  }

  function drawList(){
    if(!OPEN){ list.hidden=true; list.innerHTML=''; more.style.display='none'; return; }
    list.hidden=false;
    var rows=OPEN==='followers'?D.followers:D.following, total=rows.length;
    // Phone: up to 20 all show; past that, 16 until "See all". Desktop, where
    // the list runs in three columns: 24 first, eight rows of three (Carter,
    // 2026-12-20), then "See all".
    var wide=window.matchMedia('(min-width:700px)').matches;
    if(wide){ if(total>24 && !ALL[OPEN]) rows=rows.slice(0,24); }
    else if(total>20 && !ALL[OPEN]) rows=rows.slice(0,16);
    // style.display, not hidden: .btn's display:inline-block beats [hidden].
    more.style.display = rows.length===total ? 'none' : '';
    more.textContent='See all '+total;
    // Columns on a desktop once the list is long (Carter, 2026-12-01): 9–16
    // people in two, 17 or more in three.
    var n=rows.length;
    list.classList.toggle('cols2', n>=9 && n<17); list.classList.toggle('cols3', n>=17);
    // Two columns on a phone too, the @name under the name (Carter, 2026-12-09: "condense it").
    list.classList.toggle('pcols', n>=6);
    list.innerHTML = people(rows, OPEN==='followers' ? 'Nobody yet.' : 'Not following anyone yet.');
  }

  function count(n, word){
    return '<a data-f="'+word+'" class="'+(OPEN===word?'on':'')+'"><b>'+n+'</b> '
      + (word==='followers' ? ('follower'+(n===1?'':'s')) : 'following') + '</a>';
  }

  function draw(){
    line.hidden=false;
    // The line's negative top margin exists to hug the bio, which it continues.
    // With no bio to hug it pulled straight up into the name and username
    // instead — which is what an unclaimed rider's page looked like. Read the
    // bio's real visibility rather than its text: your own bio is a button that
    // shows even when empty, because an editable thing showing nothing cannot
    // be found.
    var showing = bio && getComputedStyle(bio).display !== 'none';
    line.classList.toggle('nobio', !showing);
    line.innerHTML = count(D.followers.length,'followers')+' &middot; '+count(D.following.length,'following');
    line.querySelectorAll('a').forEach(function(a){
      a.onclick=function(){
        var w=a.getAttribute('data-f');
        OPEN = OPEN===w ? null : w;      // clicking the open one closes it again
        draw(); drawList();
      };
    });
    drawList();

    // The button only means something for a signed-in reader looking at
    // somebody else's claimed page. Everywhere else it would be a control that
    // can only say no: your own page has nobody to follow, and a page nobody
    // has claimed has nobody on the other end of it.
    if(!btn) return;
    var canFollow = D.me && D.me !== slug && D.claimed && !BLOCKED;
    btn.hidden = !canFollow;
    // One yellow button (Carter, 2026-11-25): Follow while you don't follow
    // them, then Compare takes the yellow and Unfollow goes quiet.
    var cmp=document.getElementById('hero_cmp');
    if(cmp) cmp.className = canFollow && !D.you ? 'btn alt' : 'btn';
    if(!canFollow) return;
    btn.textContent = D.you ? 'Unfollow' : 'Follow';
    btn.className = D.you ? 'btn alt' : 'btn';
    btn.disabled = busy;
  }

  function act(){
    if(busy) return;
    busy=true; draw();
    fetch('/api/follow/'+encodeURIComponent(slug),
      { method: D.you ? 'DELETE' : 'POST', credentials:'same-origin' })
      .then(function(r){ return r.json().then(function(j){
        if(!r.ok) throw new Error(j.error||('HTTP '+r.status)); return j; }); })
      .then(function(j){
        // The answer carries the fresh lists, so the count under the bio moves
        // in the same frame as the button above it.
        D.you=j.you; D.followers=j.followers; D.following=j.following;
        CoasterHub.noteWrite();   // buzzes, and the next page reads follows fresh
        // Just followed someone, in the app: offer notifications (2026-10-30).
        if(j.you && CoasterHub.askPush) CoasterHub.askPush();
      })
      .catch(function(e){ console.error(e); })
      .then(function(){ busy=false; draw(); });
  }
  if(btn) btn.onclick=act;

  var loud=function(){ FOLLOWS_LOUD=1; var c=document.getElementById('hero_cmp'); if(c) c.className='btn'; };
  followsOnce(slug)
    .then(function(d){ if(!d){ loud(); return; } D=d; FOLLOWS_DRAWN=draw; draw(); })
    .catch(function(){ loud(); /* not switched on, or offline: the page is fine without it */ });
}

// Report and block (2026-10-30; both app stores require them). A ⋯ button
// beside Follow on somebody else's page, for a signed-in reader. Blocking hides
// the rider from your feeds and lists and ends any follow between you; their
// page still opens, with a line saying so and a way back.
// The row beside the rider switcher, and its right-hand end where Share,
// Account and ⋯ sit. Made once, by whichever needs it first.
function badgeEnd(){
  var rb=document.querySelector('.herotop .riderbadge')||document.getElementById('hero_badge');
  if(!rb) return null;
  var row=rb.parentNode.classList.contains('badgerow') ? rb.parentNode : null;
  if(!row){ row=document.createElement('div'); row.className='badgerow'; rb.parentNode.insertBefore(row, rb); row.appendChild(rb); }
  var end=row.querySelector('.badgeend');
  if(!end){ end=document.createElement('span'); end.className='badgeend'; row.appendChild(end); }
  return end;
}

// Share this profile (Carter, 2026-10-30: "share button on profiles only").
// The phone's own share sheet: native in the app, the browser's where it has
// one, and a copied link everywhere else.
var SHARE_ICON='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg>';
function mountShare(slug, name, mine){
  var end=badgeEnd(); if(!end || document.getElementById('hero_share')) return;
  var b=document.createElement('button'); b.type='button'; b.className='sharebtn'; b.id='hero_share';
  b.setAttribute('aria-label','Share this profile'); b.innerHTML=SHARE_ICON;
  end.insertBefore(b, end.firstChild);
  // Your own page: a story picture or the link. Anyone else's: the link.
  b.onclick=function(){
    if(!mine) return link();
    CoasterHub.actionSheet('Share your profile', [
      { label:'Save or share a picture', run:function(){ story('profile'); } },
      { label:'Send a link', run:link }
    ]);
  };
  function link(){
    var url='https://coasterhub.org/user/'+encodeURIComponent(slug);
    var title=(mine?'My':name+'’s')+' coaster count on Coaster Hub';
    var P=window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    if(CoasterHub.inApp() && P){ P.share({ title:title, url:url, dialogTitle:'Share profile' }).catch(function(){}); return; }
    if(navigator.share){ navigator.share({ title:title, url:url }).catch(function(){}); return; }
    var done=function(){ CoasterHub.toast('<span>Link copied.</span>'); };
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function(){ prompt('Copy this link:', url); });
    else prompt('Copy this link:', url);
  }
}

// The story pictures (story.js, 2026-12-22), loaded the first time one is asked
// for. STORY.profile is filled by render(), STORY.alltime too; STORY.passport and .year by the season card.
var STORY={}, STORY_P=null;
function story(kind){
  if(!STORY[kind]) return;
  STORY_P=STORY_P||new Promise(function(ok,no){
    var sc=document.createElement('script'); sc.src='/story.js?v=20261227f'; sc.onload=ok; sc.onerror=function(){ STORY_P=null; no(); };
    document.head.appendChild(sc);
  });
  var slug=CoasterHub.currentUser();
  // Every picture this rider has, to switch between: [kind, label, its figures].
  var data=function(k){ return function(){ return Promise.resolve(STORY[k]()).then(function(d){
    d.slug=slug; d.name=d.name||slug; d.tint=(CoasterHub.tint(slug).match(/#[0-9a-f]+/i)||[])[0]; return d; }); }; };
  var kinds=[['passport',(STORY.year||'')+' Wrapped'],['alltime','All-Time Wrapped'],['profile','Profile']].filter(function(x){ return STORY[x[0]]; }).map(function(x){ return [x[0],x[1],data(x[0])]; });
  STORY_P.then(function(){
    window.CoasterHubStory.open(kind, kinds, slug);
  }).catch(function(){ CoasterHub.toast('<span>Could not make the picture. Check your connection.</span>'); });
}

var BLOCKED=false;
function mountSafety(acct, slug, name){
  var end=badgeEnd(), host=document.getElementById('profilehead');
  if(!end || !host || document.getElementById('hero_more')) return;
  var more=document.createElement('button'); more.type='button'; more.className='morebtn2'; more.id='hero_more';
  more.setAttribute('aria-label','Report or block'); more.textContent='\u22EF';
  end.appendChild(more);
  var note=document.createElement('p'); note.className='blocknote'; note.hidden=true;
  host.appendChild(note);
  var send=function(method, path, body){
    return fetch(path,{method:method,credentials:'same-origin',
      headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined})
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){
        if(!r.ok) throw new Error(j.error||('HTTP '+r.status)); return j; }); });
  };
  var fail=function(e){ CoasterHub.toast('<span>'+esc(e && e.message || 'Something went wrong')+'</span>'); };
  function setBlocked(on){
    BLOCKED=on;
    var fb=document.getElementById('hero_follow'); if(fb && on) fb.hidden=true;
    note.hidden=!on;
    note.innerHTML=on ? 'You blocked '+esc(name)+'. They’re hidden from your feeds and lists. <button type="button" class="linkbtn">Unblock</button>' : '';
    var u=note.querySelector('button');
    if(u) u.onclick=function(){
      send('DELETE','/api/block/'+encodeURIComponent(slug)).then(function(){
        setBlocked(false); CoasterHub.toast('<span>Unblocked '+esc(name)+'.</span>');
      }).catch(fail);
    };
  }
  setBlocked((acct.blocked||[]).indexOf(slug)>=0);
  function report(){
    var R=[['name','Offensive name or picture'],['bio','Offensive bio'],['spam','Spam or fake account'],['harass','Harassment'],['other','Something else']];
    CoasterHub.actionSheet('Why are you reporting '+name+'?', R.map(function(r){
      return { label:r[1], run:function(){
        send('POST','/api/report/'+encodeURIComponent(slug),{reason:r[0]}).then(function(){
          CoasterHub.haptic();
          CoasterHub.toast('<span>Thanks — it’s been sent for review.</span>');
        }).catch(fail);
      } };
    }));
  }
  function block(){
    CoasterHub.actionSheet('Block '+name+'? They’ll be hidden from your feeds and lists, and you won’t follow each other.', [
      { label:'Block '+name, danger:true, run:function(){
        send('POST','/api/block/'+encodeURIComponent(slug)).then(function(){
          CoasterHub.noteWrite(); setBlocked(true);
          FOLLOWS_P={};
          CoasterHub.toast('<span>Blocked '+esc(name)+'.</span>');
        }).catch(fail);
      } }]);
  }
  more.onclick=function(){
    CoasterHub.actionSheet(name, [
      { label:'Report '+name, run:report },
      BLOCKED ? { label:'Unblock '+name, run:function(){ note.querySelector('button').click(); } }
              : { label:'Block '+name, danger:true, run:block }
    ]);
  };
}

// This rider's follows, fetched once for the page (two parts of it read them).
var FOLLOWS_P={};
function followsOnce(slug){
  return FOLLOWS_P[slug] || (FOLLOWS_P[slug]=CoasterHub.follows(slug));
}

function fill(s, opts){
  opts=opts||{};
  var k=s.kpi, has=s.has||{activity:true,rideCounts:true};
  STORY.profile=function(){
    return CoasterHub.rankingsOf(CoasterHub.currentUser()).catch(function(){ return {}; }).then(function(j){
      var by=s.coastersById||{}, top=((j&&j.order)||[]).map(function(id){ return by[id]; }).filter(Boolean).slice(0,5), R=s.records||{};
      var rec=[['Tallest','tallest'],['Fastest','fastest'],['Longest','longest']].filter(function(r){ return R[r[1]]; });
      return { name:s.userName, avatar:s.avatar||'', credits:k.credits,
        figs:(k.rides&&k.rides>k.credits?[[k.rides,'Rides','Ride']]:[]).concat([[k.parks,'Parks','Park'],[k.countries,'Countries','Country']]),
        rowsTitle:top.length>=3?'My top '+top.length:'Records',
        rows:top.length>=3?top.map(function(c,i){ return [i+1,c.name,CoasterHub.parkName(c.park)]; })
          :rec.map(function(r){ var v=R[r[1]]; return [r[0],v.name,Number(v.val).toLocaleString()+' '+v.unit]; }) };
    });
  };
  // All-Time Wrapped (Carter, 2026-12-27: "an all-time list similar to how the 2026 wrapped
  // looks"): the same ticket over every coaster, dated or not. Most riders have no dates at all.
  if(k.credits) STORY.alltime=function(){
    return Promise.all([CoasterHub.rankingsOf(CoasterHub.currentUser()).catch(function(){ return {}; }), CoasterHub.globalTally().catch(function(){ return {}; })]).then(function(two){
      var by=s.coastersById||{}, GT=two[1]||{}, mine=s.byCoaster||{}, seen={}, nf=function(n){ return Number(n).toLocaleString(); };
      var order=((two[0]&&two[0].order)||[]).map(function(id){ return by[id]; }).filter(function(c){ var x=c&&CoasterHub.rideKey(c); return x && !seen[x] && (seen[x]=1); });
      var got=Object.keys(mine).filter(function(id){ return by[id]; });
      // Nothing ranked: the one highest on Global, as the yearly one does.
      var gp=function(id){ var g=GT[CoasterHub.rideKey(by[id])]||GT[id]; return g&&g.pos||1e9; };
      var c=order[0] || by[got.sort(function(a,b){ return gp(a)-gp(b) || (by[b].h||0)-(by[a].h||0) || by[a].name.localeCompare(by[b].name); })[0]];
      var again=k.rides>k.credits;
      var right=again ? { title:'Most ridden', rows:got.filter(function(id){ return mine[id].rides>1; }).sort(function(a,b){ return mine[b].rides-mine[a].rides || gp(a)-gp(b); }).slice(0,3).map(function(id){ return [by[id].name,'\u00d7'+nf(mine[id].rides)]; }) }
        : order.length>1 ? { title:'Next on my list', rows:order.slice(1,4).map(function(x,i){ return [x.name,'#'+(i+2)]; }) }
        : { title:'Top manufacturers', rows:(s.top_manufacturers||[]).slice(0,3).map(function(m){ return [m.name,nf(m.credits)]; }) };
      return { name:s.userName, avatar:s.avatar||'', year:'All-Time',
        figs:[[k.credits,'Credits','Credit']].concat(again?[[k.rides,'Rides','Ride']]:[]).concat([[k.parks,'Parks','Park'],[k.countries,'Countries','Country']]).filter(function(f){ return f[0]>0; }),
        best:{ id:c.id, title:order.length?'My #1 coaster':'On my count', name:c.name, line:CoasterHub.parkName(c.park) },
        lists:[{ title:'Top parks by '+(again?'rides':'credits'), rows:(s.top_parks||[]).slice(0,3).map(function(p){ return [CoasterHub.parkName(p.park),nf(p.val)]; }) }, right] };
    });
  };
  document.getElementById('herotop').className='herotop split';

  // Picture and bio, when this rider has set them. loadUser() carries them
  // through from /api/user/<slug>; a database without migration 008 simply
  // has neither and the block stays hidden, which is also what an untouched
  // profile looks like.
  // EVERY profile gets the same identity block — picture, name, username,
  // bio. Yours is the editable one; a visitor sees the same thing without the
  // pencils, the email or the account buttons.
  var host=document.getElementById('profilehead');
  host.style.display='block';
  CoasterHub.me().then(function(acct){
    var mine = acct && acct.slug && acct.slug===CoasterHub.currentUser();
    // Logging moved off the header and onto this page (2026-09-16), so the ways
    // in have to be here and have to be obvious: real buttons, under the number
    // they are about to change. Only for people who can actually write to this
    // count — its owner, or Carter, who logs for riders who have not claimed
    // their page yet. A visitor gets the numbers without four buttons that
    // would 401 on them.
    //
    // /log, not /user/<slug>/log: the log page picks its rider from the header
    // picker, and landing on this profile has already set it to this rider.
    // Your own page only (Carter, 2026-09-27: "hide 'log a day' from
    // everyone's accounts on my profile so i can only see my own like other
    // people"). An admin still logs for anybody from /log's rider picker.
    if (mine) {
      var own = document.querySelectorAll('#hero_acts .own');
      for (var i = 0; i < own.length; i++) own[i].hidden = false;
    }
    // Whose count you are about to look at. s.userName raw, not the escaped
    // copy: this is textContent, and an escaped one would print the entities.
    // Everyone gets the rankings, as the count and the map (Carter, 2026-09-29).
    // Nothing logged yet, there is nothing to rank (critique, 2026-10-02).
    // Your own: the long label on a computer, "Rankings" on a phone, where the
    // long one wrapped onto two lines (design check, 2026-12-17).
    document.getElementById('hero_rank').innerHTML =
      mine ? '<span class="rk-long">Update your rankings</span><span class="rk-short">Rankings</span>' : 'Rankings';
    var hr = document.getElementById('hero_rank');
    hr.hidden = mine && !k.credits;
    if (mine && opts.page === 'count') {
      hr.textContent = 'Add credits'; hr.href = k.credits ? '/welcome?add=1' : '/welcome'; hr.hidden = false;
      hr.removeAttribute('data-nav');
    }
    CoasterHubProfile.mount(host,
      mine ? acct : { name:s.userName, slug:CoasterHub.currentUser(), bio:s.bio, avatar:s.avatar },
      { editable: !!mine,
        // The page IS this rider, so a rename has to move the address bar too
        // or a refresh lands on a URL that no longer exists.
        onRename: function(slug){
          history.replaceState(null, '', CoasterHub.userPageHref(slug, opts.page || 'profile'));
        } });
    // Under the bio, so it goes up after the card has drawn one. mount() is
    // synchronous, so the bio is already there to insert against.
    mountFollows(host, CoasterHub.currentUser());
    if(opts.onMe) opts.onMe(acct, !!mine);
    // Someone else's page: compare them with you (/compare, 2026-10-17).
    if (acct && acct.slug && !mine && !document.getElementById('hero_cmp')) {
      // Quiet until the follow state is known (mountFollows' draw() decides), so
      // two yellow buttons never show at once. Named, not "with me", which read
      // as the page's owner speaking (critique, 2026-11-25).
      var cmp=document.createElement('a'); cmp.className='btn alt'; cmp.id='hero_cmp';
      cmp.href='/compare?b='+encodeURIComponent(CoasterHub.currentUser());
      // A long one-word name ran out of the button (Carter, 2026-12-28).
      var fn=String(s.userName||CoasterHub.currentUser()).split(' ')[0];
      cmp.textContent=fn.length>14?'Compare':'Compare with '+fn;
      if(FOLLOWS_DRAWN) FOLLOWS_DRAWN(); else if(FOLLOWS_LOUD) cmp.className='btn';
      var fb=document.getElementById('hero_follow'); fb.parentNode.insertBefore(cmp, fb.nextSibling);
    }
    mountShare(CoasterHub.currentUser(), s.userName || CoasterHub.currentUser(), !!mine);
    if (acct && acct.slug && !mine && Array.isArray(acct.blocked)) mountSafety(acct, CoasterHub.currentUser(), s.userName || CoasterHub.currentUser());
    // The Account menu goes up beside the rider switcher, out of the way, on
    // every width (Carter, 2026-10-02): to its right on a desktop, at the far
    // right on a phone. Moved, not copied, so its buttons keep their handlers.
    var am=host.querySelector('.acctmenu'), end=am && badgeEnd();
    if(am && end){
      end.appendChild(am);
      // A choice made closes the menu (Change password opens its form in the card).
      Array.prototype.forEach.call(am.querySelectorAll('button'), function(b){ b.addEventListener('click', function(){ am.open=false; }); });
    }
  });

  // Two numbers, two lines, and nothing else. The headline used to be prose —
  // "<span> years of chasing credits", then "N coasters and counting." over a
  // sentence naming the rider again — and prose here ages badly: Sean's page
  // once announced "1 years of chasing credits". Credits and rides are what
  // everyone actually compares, and they mean the same thing on every page.
  //
  // Ride totals are not known for every rider (has.rideCounts), and a page
  // printing "— rides." would read as a bug, so that line is simply absent
  // when there is nothing to put in it.
  var hh=document.getElementById('hero_h');
  hh.textContent='';
  hh.removeAttribute('style');
  // Each line is the way to the page behind it: the coaster and ride totals go
  // to this rider's count, the ranked total to their list. Built as real links
  // with a real href rather than click handlers, so they middle-click, they can
  // be copied, and they say where they go in the status bar.
  //
  // The href is built here rather than left to initNav's data-nav pass: that
  // runs before render() exists to create these, so a data-nav attribute would
  // never be resolved and the link would point at the bare page.
  var line=function(t,page,before){
    var d=document.createElement(page?'a':'span');
    if(page) d.href=CoasterHub.userPageHref(CoasterHub.currentUser(),page);
    d.textContent=t; hh.insertBefore(d,before||null); return d;
  };
  // Rides are shown only for a rider who has claimed their page — see the note
  // on claimedSlugs() in worker.js. Unclaimed, the number is one row per
  // imported credit rather than a count anybody kept, so it is hidden rather
  // than deleted: the real figures stay in the table and appear the day the
  // page is claimed.
  var showRides = has.rideCounts && s.claimed;
  line(nf(k.credits)+(k.credits===1?' credit.':' credits.'),'count');
  // Credits, ranked, rides (Carter, 2026-12-22): ranked is out of the credits.
  var ridesLine = showRides ? line(nf(k.rides)+' rides.','count') : null;
  // A ranking lives in its own table, so it arrives after the count does and the
  // line appears a beat later rather than holding up the other two. A
  // rider with an empty list still gets "0 ranked." — the riders page says 0
  // beside their name too, and a missing line would read as "unknown".
  fetch('/api/rankings/'+encodeURIComponent(CoasterHub.currentUser()||''))
    .then(function(r){ return r.ok ? r.json() : {order:[]}; })
    .then(function(d){
      // Nobody with an empty list gets a "0 ranked." headline (critique, 2026-11-21).
      // A Möbius coaster counted as two credits is two places (s.doubles).
      var dbl=(s.doubles||[]).filter(function(id){ return (d.order||[]).indexOf(id)>=0; }).length;
      if((d.order||[]).length) line(nf((d.order||[]).length+dbl)+' ranked.','rankings',ridesLine);
      if(opts.onOrder) opts.onOrder(d.order||[]);
    })
    .catch(function(){ /* no ranking to report is better than a wrong one */ });

}
window.CHHead={ fill:fill, followsOnce:followsOnce, STORY:STORY, story:story };
})();
