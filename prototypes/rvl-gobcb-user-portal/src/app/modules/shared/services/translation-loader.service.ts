// import { TranslateLoader } from '@ngx-translate/core';
// import { HttpClient } from '@angular/common/http';
// import { Observable, forkJoin } from 'rxjs';
// import { map } from 'rxjs/operators';

// export class MultiTranslateHttpLoader implements TranslateLoader {
//   constructor(private http: HttpClient, private paths: string[]) {}

//   getTranslation(lang: string): Observable<any> {
//     const requests = this.paths.map((path) =>
//       this.http.get(`${path}/${lang}.json`)
//     );

//     // Combine and merge all JSON files
//     return forkJoin(requests).pipe(
//       map((responses) =>
//         responses.reduce((acc, response) => ({ ...acc, ...response }), {})
//       )
//     );
//   }
// }
