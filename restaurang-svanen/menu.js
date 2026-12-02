const menuGroups=[
{title:'Pizza',note:'Tomatsås och ost ingår på alla pizzor.',items:[
{id:'p1',no:1,name:'Margherita',price:110,description:'Tomatsås, mozzarella och färsk basilika.',vegetarian:true},
{id:'p2',no:2,name:'Vesuvio',price:120,description:'Skinka och oregano.'},
{id:'p3',no:3,name:'Capricciosa',price:125,description:'Skinka och färska champinjoner.'},
{id:'p4',no:4,name:'Hawaii',price:125,description:'Skinka och ananas.'},
{id:'p5',no:5,name:'Diavola',price:135,description:'Stark salami, chili och rödlök.'},
{id:'p6',no:6,name:'Vegetariana',price:130,description:'Champinjoner, paprika, rödlök, oliver och kronärtskocka.',vegetarian:true},
{id:'p7',no:7,name:'Kebabpizza',price:145,description:'Kebabkött, rödlök, feferoni och kebabsås.'},
{id:'p8',no:8,name:'Svanens special',price:155,description:'Oxfilé, champinjoner, rödlök och bearnaisesås.'},
{id:'p9',no:9,name:'Kycklingpizza',price:145,description:'Kyckling, paprika, curry och vitlökssås.'},
{id:'p10',no:10,name:'Quattro formaggi',price:140,description:'Mozzarella, gouda, gorgonzola och fetaost.',vegetarian:true}]},
{title:'Kebab',note:'Välj mild sås, stark sås eller vitlökssås.',items:[
{id:'k11',no:11,name:'Kebab i bröd',price:105,description:'Kebabkött, sallad, tomat, gurka och rödlök i bröd.'},
{id:'k12',no:12,name:'Kebabrulle',price:115,description:'Kebabkött och krispiga grönsaker i tunnbröd.'},
{id:'k13',no:13,name:'Kebabtallrik',price:135,description:'Kebabkött, pommes frites, grönsaker och sås.'},
{id:'k14',no:14,name:'Kycklingtallrik',price:140,description:'Grillad kyckling, pommes frites, grönsaker och sås.'},
{id:'k15',no:15,name:'Falafelrulle',price:110,description:'Falafel, sallad, tomat, gurka och vitlökssås.',vegetarian:true},
{id:'k16',no:16,name:'Falafeltallrik',price:125,description:'Falafel, pommes frites, hummus och grönsaker.',vegetarian:true}]},
{title:'À la carte',note:'Serveras med sallad och val av pommes frites eller ris.',items:[
{id:'a17',no:17,name:'Grillad kycklingfilé',price:175,description:'Saftig kycklingfilé med vitlökssmör och grillad citron.'},
{id:'a18',no:18,name:'Schnitzel',price:165,description:'Panerad fläskschnitzel med citron, kapris och ärter.'},
{id:'a19',no:19,name:'Svanens burgare',price:165,description:'Nötkött, cheddar, sallad, tomat och husets dressing.'},
{id:'a20',no:20,name:'Grillad halloumi',price:165,description:'Halloumi med ugnsrostade grönsaker och örtkräm.',vegetarian:true},
{id:'a21',no:21,name:'Oxfilépasta',price:185,description:'Pasta med oxfilé, champinjoner och krämig pepparsås.'},
{id:'a22',no:22,name:'Krämig svamppasta',price:155,description:'Pasta med champinjoner, grädde, vitlök och persilja.',vegetarian:true}]},
{title:'Sallader',note:'Bröd och dressing ingår.',items:[
{id:'s23',no:23,name:'Grekisk sallad',price:125,description:'Fetaost, oliver, tomat, gurka, paprika och rödlök.',vegetarian:true},
{id:'s24',no:24,name:'Kycklingsallad',price:135,description:'Kyckling, sallad, tomat, gurka och majs.'},
{id:'s25',no:25,name:'Kebabsallad',price:135,description:'Kebabkött, sallad, feferoni och kebabsås.'},
{id:'s26',no:26,name:'Halloumisallad',price:140,description:'Grillad halloumi, sallad, avokado och rödlök.',vegetarian:true}]},
{title:'Tillbehör',items:[
{id:'t27',name:'Pommes frites',price:45,description:'En extra portion krispiga pommes.',vegetarian:true},
{id:'t28',name:'Vitlöksbröd',price:45,description:'Ugnsbakat bröd med vitlökssmör.',vegetarian:true},
{id:'t29',name:'Extra sås',price:15,description:'Mild kebabsås, stark kebabsås eller vitlökssås.',vegetarian:true},
{id:'t30',name:'Pizzasallad',price:15,description:'Strimlad vitkål med vinägrett.',vegetarian:true}]},
{title:'Dryck',items:[
{id:'d31',name:'Läsk',price:30,description:'Cola, Fanta eller Sprite. 33 cl.'},
{id:'d32',name:'Mineralvatten',price:30,description:'Naturellt eller citron. 33 cl.'},
{id:'d33',name:'Ayran',price:25,description:'Yoghurtdryck. 25 cl.'},
{id:'d34',name:'Kaffe',price:25,description:'En kopp nybryggt kaffe.'}]}];
const lunchMenus=[
[{id:'lm1',name:'Kycklinggryta med ris',price:115,description:'Krämig kycklinggryta med paprika.'},{id:'lm2',name:'Vegetarisk lasagne',price:110,description:'Med spenat, tomat och ost.',vegetarian:true}],
[{id:'lt1',name:'Pannbiff med potatis',price:115,description:'Med gräddsås och lingon.'},{id:'lt2',name:'Falafeltallrik',price:110,description:'Med pommes frites, sallad och hummus.',vegetarian:true}],
[{id:'lo1',name:'Schnitzel med pommes',price:115,description:'Med citron och ärter.'},{id:'lo2',name:'Krämig svamppasta',price:110,description:'Med vitlök och persilja.',vegetarian:true}],
[{id:'lto1',name:'Grillad kyckling med ris',price:115,description:'Med örtsås och grönsaker.'},{id:'lto2',name:'Halloumitallrik',price:115,description:'Med pommes frites och örtkräm.',vegetarian:true}],
[{id:'lf1',name:'Svanens fredagsburgare',price:120,description:'Med cheddar och pommes frites.'},{id:'lf2',name:'Vegetarisk lasagne',price:110,description:'Med spenat, tomat och ost.',vegetarian:true}]
];

// Extra lunch alternatives have their own prices and stable IDs per weekday.
const lunchPizzas=[
 {name:'Margherita till lunch',description:'Tomatsås, mozzarella och färsk basilika.',vegetarian:true},
 {name:'Vesuvio till lunch',description:'Tomatsås, ost och skinka.'},
 {name:'Capricciosa till lunch',description:'Tomatsås, ost, skinka och champinjoner.'},
 {name:'Hawaii till lunch',description:'Tomatsås, ost, skinka och ananas.'},
 {name:'Vegetariana till lunch',description:'Tomatsås, ost, champinjoner, paprika och oliver.',vegetarian:true}
];
lunchMenus.forEach((items,day)=>items.push(
 {...lunchPizzas[day],id:'lunch-pizza-'+day,price:110},
 {id:'lunch-kebab-'+day,name:'Kebabtallrik till lunch',price:115,description:'Kebabkött, pommes frites, grönsaker och valfri kebabsås.'}
));
