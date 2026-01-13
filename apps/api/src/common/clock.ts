import { Injectable } from '@nestjs/common'

@Injectable()
export class Clock {
  private offsetMs = 0

  now() {
    return new Date(Date.now() + this.offsetMs)
  }

  travel(milliseconds: number) {
    this.offsetMs += milliseconds
  }
}
