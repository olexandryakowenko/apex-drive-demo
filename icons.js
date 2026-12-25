const paths={
 garage:'M3 20V8l9-5 9 5v12M7 20V10h10v10M7 14h10M7 18h10',
 car:'M3 16V12l2-2 2-5h10l2 5 2 2v5H3v-1ZM5 10h14M6 14h2m8 0h2M5 17v2m14-2v2',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 history:'M3 5v5h5M3.5 10a9 9 0 1 1 .5 6M12 7v5l3 2',
 service:'M15 3a6 6 0 0 0-6 8l-6 6a2.8 2.8 0 1 0 4 4l6-6a6 6 0 0 0 8-7l-4 4-4-1-1-4 4-4Z',
 profile:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 6 0 0 1 16 0',
 bell:'M5 10a7 7 0 1 1 14 0v3l2 4H3l2-4v-3ZM10 20q2 2 4 0',
 edit:'M4 16 16 4c1.8-1.8 5.8 2.2 4 4L8 20l-5 1 1-5Zm10-10 4 4',
 shield:'M12 2 3.8 5.5v6Q4 18 12 22q8-4 8.2-10.5v-6ZM8.5 12l2.5 2.5 4.5-5',
 phone:'M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2ZM11 18h2',
 lock:'M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3m-4 5v2',
 check:'m5 12 4 4L19 6',
 scan:'M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4m0 6v4q0 2-2 2h-4m-6 0H5q-2 0-2-2v-4m2-3h4l2-5 3 10 2-5h3',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
 oil:'M3 11h3l3-3h6l3 3 4-2-1 3-5 4-1 2H9l-6-5zM9 5h6m-3 0v3m-9 3H2V8h4l1 2',
 drop:'M12 2C10 5 5 10 5 14a7 7 0 0 0 14 0c0-4-4-9-7-12Zm-3 12q0 2 2 3',
 wind:'M3 8h9a3 3 0 1 0-3-3m-7 7h16a3 3 0 1 0-3-3M5 16h8a3 3 0 1 1-3 3',
 layers:'m12 3 10 5-10 5L2 8 12 3ZM2 12l10 5 10-5M2 16l10 5 10-5',
 disc:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 6v.1M6 12v.1M18 12v.1M12 18v.1',
 gauge:'M4 18a10 10 0 1 1 16 0H4Zm8-4 5-6M6 12h1m5-6v1',
 x:'M6 6l12 12m0-12L6 18',
 list:'M8 3h8v4H8zM8 5H5v16h14V5h-3M9 12h6m-6 4h4',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
 print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z',
 cal:'M4 6h16v15H4zM4 10h16M8 3v5m8-5v5m-8 7h2m4 0h2',
 chat:'M3 4h18v13H9l-6 4zM8 9h8m-8 4h5',
 box:'M3 7l9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10M8 4l9 5'
};
export function icon(name,size=20){
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
