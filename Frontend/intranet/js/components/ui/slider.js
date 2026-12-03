const Slider = {
 props:{items:{type:Array,default:()=>[]},height:{type:String,default:'256px'},title:{type:String,default:''},itemComponent:{type:String,default:''},itemType:{type:String,default:''}},
 data(){return{canScrollPrev:false,canScrollNext:false,resizeObserver:null};},
 computed:{
  slides(){if(!this.items?.length)return[];return this.items[0].items?this.items.flatMap(group=>group.items):this.items;},
  isCardCarousel(){return Boolean(this.itemComponent);},
  displayTitle(){const value=String(this.title||'').trim();return value?value.charAt(0).toLocaleUpperCase('es-PE')+value.slice(1):'';}
 },
 watch:{slides:{handler(newVal){
  if(!this.isCardCarousel&&newVal.length)this.$nextTick(()=>{if(window.initFlowbite)window.initFlowbite();});
  if(this.isCardCarousel)this.$nextTick(this.updateScrollControls);
 },immediate:true}},
 mounted(){
  if(this.isCardCarousel){
   this.$nextTick(()=>{
    this.updateScrollControls();
    if(window.ResizeObserver){
     this.resizeObserver=new ResizeObserver(this.updateScrollControls);
     if(this.$refs.track)this.resizeObserver.observe(this.$refs.track);
    }
   });
   window.addEventListener('resize',this.updateScrollControls);
  }
 },
 beforeUnmount(){
  if(this.resizeObserver)this.resizeObserver.disconnect();
  window.removeEventListener('resize',this.updateScrollControls);
 },
 updated(){if(this.isCardCarousel)this.$nextTick(this.updateScrollControls);},
 methods:{
  scrollItems(direction){
   const track=this.$refs.track;if(!track)return;
   const first=track.querySelector('.app-slider-card-item');
   const distance=first?first.getBoundingClientRect().width+16:track.clientWidth*.8;
   track.scrollBy({left:direction*distance,behavior:'smooth'});
  },
  updateScrollControls(){
   const track=this.$refs.track;if(!track)return;
   const hasOverflow=track.scrollWidth>track.clientWidth+2;
   this.canScrollPrev=hasOverflow&&track.scrollLeft>2;
   this.canScrollNext=hasOverflow&&track.scrollLeft+track.clientWidth<track.scrollWidth-2;
  },
  onTrackScroll(){this.updateScrollControls();}
 },
 template:`
 <section v-if="isCardCarousel" class="app-slider-cards">
  <div v-if="title" class="card-persona-heading app-slider-heading">
   <h2 class="text-xl font-bold text-gray-800">{{ displayTitle }}</h2>
   <span class="card-persona-count">{{ items.length }} {{ items.length===1?'persona':'personas' }}</span>
  </div>
  <div class="app-slider-cards-container">
   <div class="app-slider-controls app-slider-controls--left">
    <button v-if="canScrollPrev" type="button" class="app-slider-arrow" aria-label="Ver tarjetas anteriores" @click="scrollItems(-1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
   </div>
   <div ref="track" class="app-slider-cards-track" @scroll="onTrackScroll">
    <div v-for="(item,index) in items" :key="item.raw?.id||item.imageId||index" class="app-slider-card-item">
     <component :is="itemComponent" :items="[item]" :type="itemType" :carousel-item="true"/>
    </div>
   </div>
   <div class="app-slider-controls app-slider-controls--right">
    <button v-if="items.length>1 && canScrollNext" type="button" class="app-slider-arrow" aria-label="Ver más tarjetas" @click="scrollItems(1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
   </div>
  </div>
 </section>
 <div v-else class="relative w-full" :style="{height:height}" data-carousel="slide">
  <div class="relative h-full overflow-hidden">
   <div v-for="(slide,index) in slides" :key="index" :class="[index===0?'duration-1000 ease-in-out h-full':'hidden duration-1000 ease-in-out h-full']" data-carousel-item>
    <a v-if="slide.url_destination" :href="slide.url_destination"><img :src="slide.image" :alt="slide.image_name||slide.text||''" class="absolute block w-full h-full object-cover"></a>
    <img v-else :src="slide.image" :alt="slide.image_name||slide.text||''" class="absolute block w-full h-full object-cover">
   </div>
  </div>
  <div class="absolute z-30 flex -translate-x-1/2 bottom-5 left-1/2 space-x-3 rtl:space-x-reverse">
   <button v-for="(slide,index) in slides" :key="'dot-'+index" type="button" class="w-3 h-3 rounded-full bg-white/50 hover:bg-white" :data-carousel-slide-to="index"></button>
  </div>
  <button type="button" class="absolute top-0 start-0 z-30 flex items-center justify-center h-full px-4" data-carousel-prev><span class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/30"><svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m15 19-7-7 7-7"/></svg></span></button>
  <button type="button" class="absolute top-0 end-0 z-30 flex items-center justify-center h-full px-4" data-carousel-next><span class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/30"><svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m9 5 7 7-7 7"/></svg></span></button>
 </div>
 `
};