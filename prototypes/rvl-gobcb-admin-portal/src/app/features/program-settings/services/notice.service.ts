import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { IProgramSettings } from '../models/program-settings.model';

@Injectable({
  providedIn: 'root'
})
export class NoticeService {
  resourceUrl: string = '';
  constructor( 
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
   }

   getAllNotice(){
    return this.http.get<any>(`${this.resourceUrl}/general-notice`);
   }

   getNoticeById(noticeId:number){
    return this.http.get(`${this.resourceUrl}/general-notice/${noticeId}`);
   }

   addNotice(payload:any){
    return this.http.post(`${this.resourceUrl}/general-notice`, payload, { observe: 'response' })
   }

   updateNotice(noticeId:number,payload:any){
    return this.http.put(`${this.resourceUrl}/general-notice/${noticeId}`, payload);
   }

   deleteNotice(noticeId:number){
    return this.http.delete(`${this.resourceUrl}/general-notice/${noticeId}`, { observe: 'response' });
   }
   
   getAllPrograms() {
    return this.http.get<any>(`${this.resourceUrl}/program`);
  }

  getProgramSettings(programId: number) {
    return this.http.get<IProgramSettings>(`${this.resourceUrl}/program-settings/${programId}`);
  }

}
