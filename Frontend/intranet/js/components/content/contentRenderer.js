const COMPONENT_MAP={
 accordion:'accordion',table:'data-table','listing-block-table':'listing-block','listing-block-card':'listing-block',
 list:'data-list','list-decimal':'data-list',slider:'app-slider','card-grid':'card-grid',
 'card-persona':'card-persona','card-persona-cumpleanios':'card-persona','card-persona-anios-servicio':'card-persona',
 'card-grid-compact':'card-grid-compact','card-vertical-desc':'card-vertical-desc','card-vertical-simple':'card-vertical-simple',
 'info-card':'info-card','html-content':'html-content'
};
const SINGLE_INSTANCE_TYPES=['accordion','table','listing-block-table','listing-block-card','list','list-decimal','slider'];
const ContentRenderer={
 props:{blocks:{type:Array,default:()=>[]}},
 methods:{
  getComponent(type){return COMPONENT_MAP[type]||'html-content';},
  isGrouped(data){return Array.isArray(data)&&data.length>0&&data[0].title!==undefined;},
  shouldSplitIntoGroups(type){return !SINGLE_INSTANCE_TYPES.includes(type);},
  isPersonaType(type){return ['card-persona','card-persona-cumpleanios','card-persona-anios-servicio'].includes(type);},
  isCarouselGroup(type,group){
   const title=String(group?.title||'').trim().toLocaleLowerCase('es-PE');
   return this.isPersonaType(type)&&(title==='próximos'||title==='recientes');
  },
  getGroupKey(group,index){return group?.title||index;}
 },
 template:`
 <div class="space-y-12">
  <template v-for="block in blocks" :key="block.block">
   <section v-if="!shouldSplitIntoGroups(block.type)">
    <component :is="getComponent(block.type)" :items="block.data" :type="block.type"/>
   </section>
   <template v-else>
    <template v-if="isGrouped(block.data)">
     <template v-for="(group,idx) in block.data" :key="getGroupKey(group,idx)">
      <app-slider v-if="isCarouselGroup(block.type,group)" :items="group.items" :title="group.title" item-component="card-persona" :item-type="block.type"/>
      <component v-else :is="getComponent(block.type)" :title="group.title" :items="group.items" :type="block.type"/>
     </template>
    </template>
    <section v-else><component :is="getComponent(block.type)" :items="block.data" :type="block.type"/></section>
   </template>
  </template>
 </div>
 `
};