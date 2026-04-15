/**
 * Cabin Hunter Bookmarklet
 * ========================
 *
 * INSTALLATION:
 * 1. Create a new bookmark in your browser.
 * 2. Set the name to "Save to Cabin Hunter" (or anything you like).
 * 3. Set the URL to the entire "javascript: void function..." block below
 *    (copy from the line that starts with "javascript:" through to the
 *    closing parenthesis and semicolon).
 * 4. Alternatively, drag the link below to your bookmarks bar if you're
 *    viewing this file via a browser.
 *
 * USAGE:
 * Navigate to a listing on domain.com.au or realestate.com.au, then click
 * the bookmark. A new tab will open in Cabin Hunter with the listing
 * details pre-filled in the Add Listing form.
 *
 * CONFIGURATION:
 * Replace APP_URL below with your actual Cabin Hunter URL if different.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * THE BOOKMARKLET (copy everything from "javascript:" to the final ";")
 * ──────────────────────────────────────────────────────────────────────────
 */

// prettier-ignore
javascript: void function(){
  var APP_URL='http://localhost:5173';
  var host=location.hostname.toLowerCase();
  var url=location.href;
  var price='';
  var address='';

  // ── Helpers ──────────────────────────────────────────────────────────────

  function clean(s){return s?s.replace(/\s+/g,' ').trim():'';}

  function firstText(sel){
    var el=document.querySelector(sel);
    return el?clean(el.textContent):'';
  }

  function parsePrice(s){
    if(!s)return '';
    var m=s.match(/[\d,]+/);
    return m?m[0].replace(/,/g,''):'';
  }

  // ── domain.com.au ────────────────────────────────────────────────────────

  if(host.includes('domain.com.au')){
    // Address: og:title meta tag, or h1
    address=document.querySelector('meta[property="og:title"]')
      ?.getAttribute('content')||'';
    if(!address)address=firstText('h1[data-testid="listing-details__summary-title"]');
    if(!address)address=firstText('h1');

    // Price
    var priceEl=document.querySelector('[data-testid="listing-details__summary-title"] + * [data-testid]')
      ||document.querySelector('[class*="price"]')
      ||document.querySelector('[data-testid*="price"]');
    price=parsePrice(priceEl?clean(priceEl.textContent):'');

    // Fallback: look for $XXX,XXX pattern anywhere on page
    if(!price){
      var m2=document.body.innerText.match(/\$\s*([\d,]+)/);
      if(m2)price=m2[1].replace(/,/g,'');
    }
  }

  // ── realestate.com.au ────────────────────────────────────────────────────

  else if(host.includes('realestate.com.au')){
    address=document.querySelector('meta[property="og:title"]')
      ?.getAttribute('content')||'';
    if(!address)address=firstText('h1.property-info-address');
    if(!address)address=firstText('[class*="Address"]');
    if(!address)address=firstText('h1');

    var priceEl2=document.querySelector('[class*="price"]')||document.querySelector('[data-testid*="price"]');
    price=parsePrice(priceEl2?clean(priceEl2.textContent):'');
    if(!price){
      var m3=document.body.innerText.match(/\$\s*([\d,]+)/);
      if(m3)price=m3[1].replace(/,/g,'');
    }
  }

  else{
    alert('Cabin Hunter: This bookmarklet only works on domain.com.au or realestate.com.au');
    return;
  }

  // ── Build URL and open ───────────────────────────────────────────────────

  var params=new URLSearchParams();
  if(url)params.set('url',url);
  if(price)params.set('price',price);
  if(address)params.set('address',address);

  window.open(APP_URL+'/add?'+params.toString(),'_blank');
}();
