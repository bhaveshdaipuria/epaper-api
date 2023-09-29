import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import {Strategy, ExtractJwt} from 'passport-jwt'


type JwtPayload = {
    sub : string;   //userId
    email : string;
    role : string;
}

@Injectable()
export class AtStrategy extends PassportStrategy(Strategy, 'jwt'){


    constructor(){
        super({
            jwtFromRequest : ExtractJwt.fromAuthHeaderAsBearerToken(),
            secretOrKey:'at-secret'
        });
    }



validate(payload:any){
    return payload;
    /*
        since nestjs is using epxpres under the hood, it is going to do
        req.user = payload;
        It is going to attach the user object to the request object,
        the validate function just works like that
    */
}










}