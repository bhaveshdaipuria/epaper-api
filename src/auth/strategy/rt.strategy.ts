import { PassportStrategy } from "@nestjs/passport";
import {Strategy, ExtractJwt} from 'passport-jwt'
import { Request } from 'express'
import { Injectable } from "@nestjs/common";

@Injectable()
export class RtStrategy extends PassportStrategy(Strategy, 'jwt-refresh'){


    constructor(){
        super({
            jwtFromRequest : ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey:'rt-secret',
            passReqToCallback : true,
        });
    }



validate(req: Request, payload:any){
    const refreshToken = req.get('authorization').replace('Bearer','').trim();
    return{
        ...payload,
        refreshToken
    }
    /*
        passReqToCallback - specifies that we want to get back the refresh token,
        In jwt token strategy, it takes the token it kinda destroys it and gives back the payload,
        In rJwt token we want to get back the token hash it and store it in db
    */
}










}