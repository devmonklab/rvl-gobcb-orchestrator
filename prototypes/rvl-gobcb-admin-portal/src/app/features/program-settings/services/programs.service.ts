import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { Observable } from 'rxjs';
import { CommonService } from '../../../shared/services/common.service';

@Injectable({
  providedIn: 'root'
})
export class ProgramsService {

 resourceUrl: string = '';

  constructor( 
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
   }

   getAllPrograms() {
    return this.http.get<any>(`${this.resourceUrl}/program`);
  }
  
  getAllProgramsWithQuery(query: any): Observable<any> {
  const options: any = this.commonService.toQueryString(query);
  return this.http.get<any[]>(`${this.resourceUrl}/program?${options}`);
  }

  createProgram(programData: FormData) {
    return this.http.post<any>(`${this.resourceUrl}/program`, programData);
  }  

  updateProgram(programId: number, programData: FormData) {
    return this.http.put<any>(`${this.resourceUrl}/program/${programId}`, programData);
  }
   
  deleteProgram(programId: number) {
    return this.http.delete<any>(`${this.resourceUrl}/program/${programId}`);
  }

}
