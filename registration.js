document.addEventListener('DOMContentLoaded',()=>{
 const form=document.getElementById('business-registration');if(!form)return;
 const feedback=document.getElementById('registration-feedback'),submit=document.getElementById('registration-submit');
 const type=form.elements.businessType,customWrap=document.getElementById('custom-business-type-wrap'),customInput=form.elements.customBusinessType;
 function notice(kind,title,message,reference){
  feedback.hidden=false;feedback.className='registration-feedback '+kind;
  feedback.replaceChildren();
  const strong=document.createElement('strong');strong.textContent=title;
  const span=document.createElement('span');span.textContent=message;
  feedback.append(strong,span);
  if(reference){const small=document.createElement('small');small.textContent='Reference: '+reference;feedback.append(small)}
  feedback.scrollIntoView({behavior:'smooth',block:'center'});
 }
 type.addEventListener('change',()=>{const other=type.value==='Other';customWrap.hidden=!other;customInput.required=other;if(!other)customInput.value=''});
 form.addEventListener('submit',async event=>{
  event.preventDefault();feedback.hidden=true;if(!form.reportValidity())return;
  const d=new FormData(form),business={
   businessType:d.get('businessType'),registeredAddress:String(d.get('registeredAddress')).trim(),
   city:String(d.get('city')).trim(),state:String(d.get('state')).trim(),country:String(d.get('country')).trim(),
   postalCode:String(d.get('postalCode')).trim(),phone:String(d.get('businessPhone')).trim(),
   email:String(d.get('businessEmail')).trim(),currency:d.get('currency')
  };
  ['legalBusinessName','tradeName','gstin','website','customBusinessType'].forEach(k=>{const v=String(d.get(k)||'').trim();if(v)business[k]=v});
  const firstAdmin={userId:String(d.get('userId')).trim(),username:String(d.get('username')).trim(),
   name:String(d.get('adminName')).trim(),mobile:String(d.get('adminMobile')).trim(),password:String(d.get('password'))};
  const email=String(d.get('adminEmail')||'').trim();if(email)firstAdmin.email=email;
  submit.disabled=true;submit.textContent='Submitting…';
  try{
   const response=await fetch('https://kanakk-api.onrender.com/api/v1/businesses/registration',{
    method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
    body:JSON.stringify({business,firstAdmin})
   });
   let result={};try{result=await response.json()}catch(_){}
   if(!response.ok){let m=result.message||result.error?.message||'Please check your details and try again.';if(Array.isArray(m))m=m.join(' ');throw new Error(m)}
   form.reset();customWrap.hidden=true;customInput.required=false;
   notice('success','Registration submitted successfully!','A KANAKK Sales Executive will call you shortly. Your account access will be activated after our team reviews your request.',result.applicationId||'Received');
  }catch(error){notice('error','Registration was not submitted',error.message||'Please try again. If the issue continues, contact the KANAKK team.')}
  finally{submit.disabled=false;submit.innerHTML='Submit registration <span>→</span>'}
 });
});